function finiteNumber(value) {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getChallengeFill(rows, rawTarget) {
  const target = Math.max(0, finiteNumber(rawTarget));
  const total = rows.reduce((sum, row) => sum + Math.max(0, finiteNumber(row?.value)), 0);
  const sum = Math.min(total, Number.MAX_VALUE);
  const reached = target > 0 && sum >= target;
  const pct = reached ? 100 : target > 0 ? Math.min(99, Math.round((sum / target) * 100)) : 0;
  return { sum, target, pct, reached };
}

export function getEventProgress(challenges, fills) {
  let total = 0;
  let reachedCount = 0;
  for (const { id } of challenges) {
    const fill = fills[id];
    const progress = fill?.reached ? 1 : fill?.sum / fill?.target;
    if (!Number.isFinite(progress) || fill.target <= 0) continue;
    total += Math.max(0, Math.min(1, progress));
    if (fill.reached) reachedCount += 1;
  }

  const count = challenges.length;
  const allGoalsReached = count > 0 && reachedCount === count;
  const average = count > 0 ? Math.round((total * 100) / count) : 0;
  return { overallPct: allGoalsReached ? 100 : Math.min(99, average), reachedCount, allGoalsReached };
}
