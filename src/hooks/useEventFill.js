import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { subscribeToChallenges, subscribeToProgress } from '../services/challenges';
import { getCurrentPeriod } from '../services/events';
import { getEffectiveTarget } from '../services/dynamicTargets';
import { getChallengeFill, getEventProgress } from '../utils/eventProgress';

export function useEventFill(groupId, eventId, event) {
  const [challenges, setChallenges] = useState([]);
  const [snapshot, setSnapshot] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const period = getCurrentPeriod(event, now);
  const periodKey = period?.periodKey;
  const scope = periodKey ? JSON.stringify([groupId, eventId, periodKey, period.periodStart.getTime()]) : null;
  const fills = snapshot?.scope === scope ? snapshot.fills : {};
  const ended = !!period && period.periodEnd <= now;
  const rolloverAt = ended ? null : period?.periodEnd.getTime();

  useEffect(() => subscribeToChallenges(groupId, eventId, setChallenges), [groupId, eventId]);

  useEffect(() => {
    if (!rolloverAt) return;
    let timer;
    const schedule = () => {
      timer = setTimeout(
        () => {
          if (Date.now() >= rolloverAt) setNow(new Date());
          else schedule();
        },
        Math.min(2147483647, Math.max(0, rolloverAt - Date.now()))
      );
    };
    schedule();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= rolloverAt) setNow(new Date());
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
        const fill = getChallengeFill(rows, target);
        setSnapshot((previous) => ({
          scope,
          fills: {
            ...(previous?.scope === scope ? previous.fills : {}),
            [c.id]: { ...fill, unit: c.unit },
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

  return { challenges, fills, period, ended, ...getEventProgress(challenges, fills) };
}
