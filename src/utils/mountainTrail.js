// Coordinates in the artwork's frame, from the foothill to the summit.
const trail = [
  [0.112, 0.875],
  [0.268, 0.771],
  [0.213, 0.659],
  [0.449, 0.585],
  [0.382, 0.503],
  [0.6, 0.383],
  [0.555, 0.327],
  [0.666, 0.172],
];

export function getMountainTrail(width, height, percent) {
  const progress = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const points = trail.map(([x, y]) => ({ x: x * width, y: y * height }));
  const segments = points.slice(1).map((end, index) => {
    const start = points[index];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    return { start, dx, dy, length: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) };
  });
  const length = segments.reduce((total, segment) => total + segment.length, 0);
  let remaining = (length * progress) / 100;
  let marker = points[0];

  const sections = segments.map((segment) => {
    const traveled = progress === 100 ? segment.length : Math.min(segment.length, remaining);
    remaining = Math.max(0, remaining - traveled);
    if (traveled > 0) {
      const ratio = traveled / segment.length;
      marker = { x: segment.start.x + segment.dx * ratio, y: segment.start.y + segment.dy * ratio };
    }
    return { ...segment, traveled };
  });

  return { sections, marker, summit: points.at(-1) };
}
