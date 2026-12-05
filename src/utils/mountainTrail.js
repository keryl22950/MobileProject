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

export function getMountainTrail(width, height, percent, waypoints) {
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

export function getUntraveledDashes(sections) {
  const dashLength = 7;
  const repeatLength = 18;
  const dashes = [];
  let distance = 0;
  let dashStart = sections.reduce((total, section) => total + section.traveled, 0);

  for (const section of sections) {
    const end = distance + section.length;
    while (dashStart < end) {
      const start = Math.max(dashStart, distance);
      const stop = Math.min(dashStart + dashLength, end);
      if (stop > start) dashes.push({ section, offset: start - distance, length: stop - start });
      if (dashStart + dashLength > end) break;
      dashStart += repeatLength;
    }
    distance = end;
  }

  return dashes;
}
