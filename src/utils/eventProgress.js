export function getEventProgress(challenges, fills) {
  let total = 0;
  let reachedCount = 0;
  for (const { id } of challenges) {
    const fill = fills[id];
    const progress = fill?.sum / fill?.target;
    if (!Number.isFinite(progress) || fill.target <= 0) continue;
    total += Math.max(0, Math.min(1, progress));
    if (fill.reached) reachedCount += 1;
  }

  const count = challenges.length;
  const allGoalsReached = count > 0 && reachedCount === count;
  const average = count > 0 ? Math.round((total * 100) / count) : 0;
  return { overallPct: allGoalsReached ? 100 : Math.min(99, average), reachedCount, allGoalsReached };
}
