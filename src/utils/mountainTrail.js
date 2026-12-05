// Coordinates in the artwork's frame, from the foothill to the summit.
const fixedTrail = [
  [0.112, 0.875],
  [0.268, 0.771],
  [0.213, 0.659],
  [0.449, 0.585],
  [0.382, 0.503],
  [0.6, 0.383],
  [0.555, 0.327],
  [0.666, 0.172],
];

function interpolate(start, end, fraction) {
  return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction };
}

function roundCorners(points) {
  const rounded = [points[0]];
  points.slice(1, -1).forEach((corner, index) => {
    const previous = points[index];
    const next = points[index + 2];
    const incoming = Math.hypot(previous.x - corner.x, previous.y - corner.y);
    const outgoing = Math.hypot(next.x - corner.x, next.y - corner.y);
    if (!incoming || !outgoing) return;

    // Cut back along both legs by the same distance to join them tangentially.
    const radius = Math.min(incoming, outgoing) * 0.42;
    const entry = interpolate(corner, previous, radius / incoming);
    const exit = interpolate(corner, next, radius / outgoing);
    rounded.push(entry);
    for (let sample = 1; sample <= 6; sample += 1) {
      const t = sample / 6;
      rounded.push(interpolate(interpolate(entry, corner, t), interpolate(corner, exit, t), t));
    }
  });
  rounded.push(points.at(-1));
  return rounded;
}

export function getMountainTrail(width, height, percent, waypoints = fixedTrail) {
  const progress = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const points = roundCorners(waypoints.map(([x, y]) => ({ x: x * width, y: y * height })));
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

  const summit = points.at(-1);
  return { sections, marker: progress === 100 ? summit : marker, summit };
}
