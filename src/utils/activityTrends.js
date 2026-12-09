import { dayKey } from './stepDays';

export const activityPeriods = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '1 mois' },
  { days: 365, label: '1 an' },
];

export const chartActivities = [
  { id: 'steps', label: 'Pas', unit: 'pas' },
  { id: 'running', label: 'Course', unit: 'km' },
  { id: 'cycling', label: 'Vélo', unit: 'km' },
];

function syncDay(activity) {
  for (const id of [activity.externalId, activity.id]) {
    const match = typeof id === 'string' && /^hc_steps_(\d{4}-\d{2}-\d{2})$/.exec(id);
    if (match) return match[1];
  }
  return null;
}

export function isStepActivity(activity) {
  return activity.presetId === 'steps' || activity.unit === 'pas' || syncDay(activity) !== null;
}

function moveDate(date, offset) {
  const next = new Date(date);
  next.setDate(next.getDate() + offset);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function activityChartWindow(now, days) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const start = moveDate(today, 1 - days);
  const end = moveDate(today, 1);
  return {
    start,
    end,
    // A synchronized day keeps the calendar date recorded by the device that imported it.
    queryStart: moveDate(start, -2),
    queryEnd: moveDate(end, 2),
  };
}

export function dailyActivitySeries(activities, activityType, { start, end }) {
  const totals = new Map();
  for (const activity of activities) {
    const steps = activityType.id === 'steps';
    const matches = steps
      ? isStepActivity(activity)
      : activity.presetId === activityType.id && activity.unit === activityType.unit;
    if (!matches || !Number.isFinite(activity.value) || activity.value < 0) continue;

    const date = activity.createdAt?.toDate?.() ?? new Date(activity.createdAt ?? NaN);
    if (!Number.isFinite(+date)) continue;
    const syncedDay = steps ? syncDay(activity) : null;
    const key = syncedDay ?? dayKey(date);
    const day = totals.get(key) ?? { synced: null, manual: null };
    if (syncedDay) day.synced = Math.max(day.synced ?? 0, activity.value);
    else day.manual = (day.manual ?? 0) + activity.value;
    totals.set(key, day);
  }

  const series = [];
  for (let date = start; date < end; date = moveDate(date, 1)) {
    const key = dayKey(date);
    const day = totals.get(key);
    // Manual steps may cover the same activity as the synchronized daily total.
    const value = day ? Math.max(day.synced ?? 0, day.manual ?? 0) : null;
    series.push({ key, date, value });
  }
  return series;
}
