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
  { id: 'swimming', target: 1, unit: 'km', label: '1 km de natation' },
  { id: 'pushups', target: 100, unit: 'reps', label: '100 pompes' },
];

const medalLevels = [
  ['bronze', 'Bronze'],
  ['argent', 'Argent'],
  ['or', 'Or'],
  ['quartz-rose', 'Quartz rose'],
  ['saphir', 'Saphir'],
  ['rubis', 'Rubis'],
  ['obsidienne', 'Obsidienne'],
];

const medalFamilies = [
  { id: 'activites', label: 'Activités', thresholds: [1, 10, 30, 75, 150, 300, 600] },
  { id: 'course', stat: 'running', label: 'Course', unit: 'km', thresholds: [10, 25, 50, 100, 250, 500, 1000] },
  {
    id: 'pas',
    stat: 'steps',
    label: 'Pas',
    unit: 'pas',
    thresholds: [10000, 50000, 100000, 250000, 500000, 1000000, 2000000],
  },
  { id: 'velo', stat: 'cycling', label: 'Vélo', unit: 'km', thresholds: [50, 150, 300, 600, 1200, 2500, 5000] },
];

export function getProfileMedals(stats, activityCount) {
  const totals = new Map(stats.map((item) => [item.id, item]));
  return medalFamilies.map(({ id, stat, label, unit, thresholds }) => {
    const item = totals.get(stat);
    const raw = stat ? (item?.unit === unit ? item.total : 0) : activityCount;
    const total = Number.isFinite(raw) && raw > 0 ? raw : 0;
    const levels = medalLevels.map(([level, name], index) => ({
      id: level,
      name,
      target: thresholds[index],
      unlocked: total >= thresholds[index],
    }));
    const earned = levels.filter((level) => level.unlocked).at(-1);
    const next = levels.find((level) => !level.unlocked);
    return { id, label, unit, total, levels, earned, next };
  });
}

export function getProfileBadges(stats) {
  const totals = new Map(stats.map((item) => [item.id, item]));
  return badges.flatMap(({ id, target, unit, label }) => {
    const item = totals.get(id);
    return item?.unit === unit && Number.isFinite(item.total) && item.total >= target
      ? [{ id, label, icon: item.icon }]
      : [];
  });
}

export function getProfileMedalHighlights(medals) {
  const rank = (medal) => medal.levels.findIndex((level) => level.id === medal.earned.id);
  return medals
    .filter((medal) => medal.earned)
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, 2);
}
