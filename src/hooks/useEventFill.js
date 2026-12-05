import { useEffect, useState } from 'react';
import { subscribeToChallenges, subscribeToProgress } from '../services/challenges';
import { getCurrentPeriod } from '../services/events';
import { getEffectiveTarget } from '../services/dynamicTargets';

export function useEventFill(groupId, eventId, event) {
  const [challenges, setChallenges] = useState([]);
  const [fills, setFills] = useState({});

  useEffect(() => subscribeToChallenges(groupId, eventId, setChallenges), [groupId, eventId]);

  useEffect(() => {
    if (!event) return;
    const period = getCurrentPeriod(event);
    if (!period || period.notStarted) return;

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
          periodKey: period.periodKey,
        });
      } catch (_err) {
        // en cas d'échec on retombe sur l'objectif de base
      }
      if (cancelled) return;

      const unsub = subscribeToProgress(groupId, eventId, c.id, period.periodKey, (rows) => {
        const sum = rows.reduce((acc, r) => acc + (r.value || 0), 0);
        const pct = target ? Math.min(100, Math.round((sum / target) * 100)) : 0;
        const reached = target > 0 && sum >= target;
        setFills((prev) => ({ ...prev, [c.id]: { pct, sum, target, unit: c.unit, reached } }));
      });
      if (cancelled) unsub();
      else unsubs.push(unsub);
    });

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [challenges, event, groupId, eventId]);

  const overallPct = challenges.length
    ? Math.round(challenges.reduce((acc, c) => acc + (fills[c.id]?.pct || 0), 0) / challenges.length)
    : 0;

  const allGoalsReached = challenges.length > 0 && challenges.every((challenge) => fills[challenge.id]?.reached);
  return { challenges, fills, overallPct, allGoalsReached };
}
