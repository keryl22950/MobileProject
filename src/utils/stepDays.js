function midnight(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function dayKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value) => String(value).padStart(2, '0'))
    .join('-');
}

export function currentStepWindow(now = new Date()) {
  return { start: midnight(now), end: now };
}

// Parcourir les dates du calendrier plutôt que des intervalles fixes de 24 h
// conserve le bon découpage lors d’un changement d’heure.
export function completedStepWindows(since, now = new Date()) {
  const windows = [];
  const today = midnight(now);
  for (let cursor = midnight(since); cursor < today;) {
    const next = new Date(cursor);
    next.setDate(next.getDate() + 1);
    next.setHours(0, 0, 0, 0);
    windows.push({ id: `hc_steps_${dayKey(cursor)}`, start: new Date(Math.max(+cursor, +since)), end: next });
    cursor = next;
  }
  return windows;
}
