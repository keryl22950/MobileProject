import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { subscribeToChallenges, subscribeToProgress } from '../services/challenges';
import { getCurrentPeriod } from '../services/events';
import { getEffectiveTarget } from '../services/dynamicTargets';
import { getEventProgress } from '../utils/eventProgress';

export function useEventFill(groupId, eventId, event) {
  const [challenges, setChallenges] = useState([]);
  const [snapshot, setSnapshot] = useState(null);
  const [, refreshPeriod] = useState(0);
  const period = getCurrentPeriod(event);
  const periodKey = period?.periodKey;
  const scope = periodKey ? JSON.stringify([groupId, eventId, periodKey, period.periodStart.getTime()]) : null;
  const fills = snapshot?.scope === scope ? snapshot.fills : {};
  const rolloverAt = period?.notStarted || event?.recurring ? period?.periodEnd.getTime() : null;

  useEffect(() => subscribeToChallenges(groupId, eventId, setChallenges), [groupId, eventId]);

  useEffect(() => {
    if (!rolloverAt) return;
    let timer;
    const schedule = () => {
      timer = setTimeout(
        () => {
          if (Date.now() >= rolloverAt) refreshPeriod((revision) => revision + 1);
          else schedule();
        },
        Math.min(2147483647, Math.max(0, rolloverAt - Date.now()))
      );
    };
    schedule();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= rolloverAt) refreshPeriod((revision) => revision + 1);
    });
    return () => {
      clearTimeout(timer);
      appState.remove();
    };
  }, [rolloverAt]);

  useEffect(() => {
    if (!scope) return;

    let cancelled = false;
    const unsubs = [];

    challenges.forEach(async (c) => {
      let target = c.target;
      try {
        target = await getEffectiveTarget({
          groupId,
          eventId,
          event,
          challenge: c,
          periodKey,
        });
      } catch (_err) {
        // en cas d'échec on retombe sur l'objectif de base
      }
      if (cancelled) return;

      const unsub = subscribeToProgress(groupId, eventId, c.id, periodKey, (rows) => {
        if (cancelled) return;
        const sum = rows.reduce((acc, r) => acc + (r.value || 0), 0);
        const reached = target > 0 && sum >= target;
        const pct = target > 0 ? Math.max(0, Math.min(reached ? 100 : 99, Math.round((sum / target) * 100))) : 0;
        setSnapshot((previous) => ({
          scope,
          fills: {
            ...(previous?.scope === scope ? previous.fills : {}),
            [c.id]: { pct, sum, target, unit: c.unit, reached },
          },
        }));
      });
      if (cancelled) unsub();
      else unsubs.push(unsub);
    });

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [challenges, event, groupId, eventId, periodKey, scope]);

  return { challenges, fills, period, ...getEventProgress(challenges, fills) };
}
