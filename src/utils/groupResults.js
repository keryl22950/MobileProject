import { getCurrentPeriod } from '../services/events';

export function periodBounds(event, periodIndex, at) {
  const current = getCurrentPeriod(event, at);
  if (
    !current ||
    current.notStarted ||
    !Number.isSafeInteger(periodIndex) ||
    periodIndex < 0 ||
    periodIndex > current.periodIndex
  ) {
    return null;
  }
  const length = +current.periodEnd - +current.periodStart;
  const end = +current.periodEnd - (current.periodIndex - periodIndex) * length;
  return { start: new Date(end - length), end: new Date(end) };
}

export function historySections(events, recurring, at, limit) {
  return events
    .filter((event) => !!event.recurring === recurring)
    .flatMap((event) => {
      const current = getCurrentPeriod(event, at);
      if (!current || current.notStarted) return [];
      const complete = recurring ? current.periodIndex : Number(+current.periodEnd <= +at);
      if (!complete) return [];
      const data = Array.from({ length: Math.min(complete, limit) }, (_, offset) => {
        const index = complete - 1 - offset;
        return {
          eventId: event.id,
          periodKey: `P${index}`,
          ...periodBounds(event, index, at),
          label: recurring ? `Période ${index + 1}` : 'Résultats',
        };
      });
      return [{ key: event.id, title: event.name, data, hasOlder: complete > limit }];
    })
    .sort((a, b) => +b.data[0].end - +a.data[0].end);
}

export function groupActivityTotals(journals) {
  const totals = new Map();
  const seen = new Set();
  for (const { path, challenge, rows } of journals) {
    const { presetId, label, unit, icon } = challenge;
    for (const row of rows) {
      if (!Number.isFinite(row.value) || row.value <= 0) continue;
      const prefix = row.userId ? row.userId + '_' : null;
      const recordedId = row.activityId ?? (prefix && row.id.startsWith(prefix) ? row.id.slice(prefix.length) : null);
      const key = JSON.stringify(recordedId && row.userId ? [row.userId, recordedId] : [path, row.id]);
      if (seen.has(key)) continue;
      seen.add(key);
      const type = JSON.stringify([presetId && presetId !== 'custom' ? presetId : label, unit]);
      const entry = totals.get(type) ?? { id: type, label, unit, icon, value: 0, count: 0 };
      entry.value += row.value;
      entry.count++;
      totals.set(type, entry);
    }
  }
  return [...totals.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr'));
}
