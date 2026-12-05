const dayMs = 86_400_000;

function localDay(value) {
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs;
}

export function getActivityStreak(activities, hasMore, today = new Date()) {
  const currentDay = localDay(today);
  const days = new Set();
  let oldest = Infinity;
  for (const { createdAt } of activities) {
    if (!createdAt) continue;
    const day = localDay(createdAt);
    if (!Number.isFinite(day) || day > currentDay) continue;
    days.add(day);
    oldest = Math.min(oldest, day);
  }
  let next = days.has(currentDay) ? currentDay : currentDay - 1;
  let count = 0;
  while (days.has(next)) {
    count++;
    next--;
  }
  return { count, incomplete: hasMore && count > 0 && oldest > next };
}

const badges = [
  { id: 'running', target: 10, unit: 'km', label: '10 km de course' },
  { id: 'cycling', target: 50, unit: 'km', label: '50 km de vélo' },
  { id: 'swimming', target: 1, unit: 'km', label: '1 km de natation' },
  { id: 'pushups', target: 100, unit: 'reps', label: '100 pompes' },
];

export function getProfileBadges(stats, activityCount) {
  const totals = new Map(stats.map((item) => [item.id, item]));
  const earned = badges.flatMap(({ id, target, unit, label }) => {
    const item = totals.get(id);
    return item?.unit === unit && Number.isFinite(item.total) && item.total >= target
      ? [{ id, label, icon: item.icon }]
      : [];
  });
  if (activityCount > 0) earned.unshift({ id: 'first', label: 'Première activité', icon: '🌟' });
  return earned;
}
