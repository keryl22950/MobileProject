function interpolate(start, end, fraction) {
  return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction };
}

// This inner triangle stays below the skyline in both 800 × 600 illustrations.
const summitPoint = { x: 520 / 800, y: 101 / 600 };
const leftFoot = { x: 95 / 800, y: 548 / 600 };
const rightFoot = { x: 700 / 800, y: 548 / 600 };

export function createMountainWaypoints(seed) {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  }
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }

  const startsLeft = random() < 0.5;
  const turns = 5 + Math.floor(random() * 3);
  const waypoints = Array.from({ length: turns }, (_, index) => {
    const depth = 0.93 * (1 - (index + random() * 0.45) / turns);
    const left = interpolate(summitPoint, leftFoot, depth);
    const right = interpolate(summitPoint, rightFoot, depth);
    const keepLeft = index % 2 === 0 ? startsLeft : !startsLeft;
    const position = keepLeft ? 0.1 + random() * 0.27 : 0.63 + random() * 0.27;
    const point = interpolate(left, right, position);
    return [point.x, point.y];
  });
  return [...waypoints, [summitPoint.x, summitPoint.y]];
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

export function getMountainTrail(width, height, percent, waypoints, goalCount = 0) {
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

  // Place checkpoints by distance along the rounded route, like the progress marker.
  const checkpoints = [];
  let nextGoal = 1;
  let distance = 0;
  for (const section of sections) {
    if (!section.length) continue;
    const end = distance + section.length;
    while (nextGoal < goalCount && (length * nextGoal) / goalCount <= end) {
      const ratio = ((length * nextGoal) / goalCount - distance) / section.length;
      checkpoints.push({
        x: section.start.x + section.dx * ratio,
        y: section.start.y + section.dy * ratio,
        percent: (nextGoal * 100) / goalCount,
      });
      nextGoal += 1;
    }
    distance = end;
  }

  const summit = points.at(-1);
  return { sections, marker: progress === 100 ? summit : marker, summit, checkpoints };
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

export function getTrailHighlight(sections) {
  const strokes = [];
  let distance = 0;
  for (const section of sections) {
    const pieces = Math.ceil(section.traveled / 8);
    for (let index = 0; index < pieces; index += 1) {
      const length = section.traveled / pieces;
      const offset = index * length;
      strokes.push({ section, offset, length, midpoint: distance + offset + length / 2 });
    }
    distance += section.traveled;
  }
  return { strokes, length: distance };
}
