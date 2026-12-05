// Le classement et les ex æquo utilisent la même précision que le score affiché.
export function rankProgress(progress) {
  const rows = progress
    .filter(({ value }) => Number.isFinite(value) && value >= 0)
    .map((row) => ({ ...row, score: Number(row.value.toFixed(2)) }))
    .sort((a, b) => b.score - a.score);
  let rank = 0;
  return rows.map((row, index) => {
    if (index === 0 || row.score !== rows[index - 1].score) rank = index + 1;
    return { ...row, rank };
  });
}
