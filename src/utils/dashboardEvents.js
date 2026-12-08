import { getActivityPeriod } from '../services/events';

export function selectActiveEvents(groups, snapshots, now, limit = 4) {
  return groups
    .flatMap((group) =>
      (snapshots[group.id]?.events ?? []).flatMap((event) => {
        const period = getActivityPeriod(event, now);
        return period ? [{ group, event, deadline: period.periodEnd.getTime() }] : [];
      })
    )
    .sort((a, b) => a.deadline - b.deadline)
    .slice(0, limit);
}
