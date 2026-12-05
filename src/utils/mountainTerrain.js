function randomFor(seed) {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const slopes = [
  [0.8, 0.14],
  [0.73, 0.51],
  [0.68, 0.27],
  [0.55, 0.71],
  [0.42, 0.39],
  [0.29, 0.7],
  [0.16, 0.43],
];

// Subdivide each slope with decreasing displacement, keeping the anchor peaks in place.
function subdivide(ridge, random, passes) {
  let points = ridge;
  for (let pass = 0; pass < passes; pass += 1) {
    points = points.flatMap((point, index) => {
      const next = points[index + 1];
      if (!next) return [point];
      const [x, y] = point;
      const [nextX, nextY] = next;
      return [point, [(x + nextX) / 2, y + (nextY - y) * (0.25 + 0.5 * random())]];
    });
  }
  return points;
}

function xAtHeight(ridge, y) {
  const index = ridge.findIndex(([, height]) => height >= y);
  const [x, height] = ridge[index - 1];
  const [nextX, nextHeight] = ridge[index];
  return x + (nextX - x) * ((y - height) / (nextHeight - height));
}

function facesBelow(ridge, bottom, color) {
  return ridge.slice(1).flatMap(([right, rightY], index) => {
    const [left, leftY] = ridge[index];
    if (Math.min(leftY, rightY) >= bottom) return [];
    const leftEdge = leftY > bottom ? left + (right - left) * ((leftY - bottom) / (leftY - rightY)) : left;
    const rightEdge = rightY > bottom ? left + (right - left) * ((bottom - leftY) / (rightY - leftY)) : right;
    return [
      {
        left: leftEdge,
        right: rightEdge,
        leftY: Math.min(leftY, bottom),
        rightY: Math.min(rightY, bottom),
        bottom,
        color,
      },
    ];
  });
}

export function createMountainTerrain(seed, periodIndex) {
  const eventRandom = randomFor(seed);
  const random = randomFor(`${seed}:${periodIndex}`);
  const between = (min, max) => min + (max - min) * random();
  const startsOnLeft = eventRandom() < 0.5;
  const leftSummit = periodIndex % 2 === 0 ? startsOnLeft : !startsOnLeft;
  const summitX = leftSummit ? between(0.36, 0.47) : between(0.59, 0.75);
  const summitY = between(0.39, 0.49);
  const summit = [summitX, summitY];
  const left = subdivide([summit, [summitX * 0.53, between(0.64, 0.74)], [0, 1]], random, 2);
  const right = subdivide([summit, [summitX + (1 - summitX) * 0.55, between(0.65, 0.8)], [1, 1]], random, 2);
  const leftRidge = [...left].reverse();
  const distant = subdivide(
    [
      [0, 0.66],
      [between(0.16, 0.25), 0.52],
      [0.43, 0.65],
      [0.66, 0.53],
      [0.79, 0.67],
      [1, 0.55],
    ],
    random,
    2
  );
  const foothills = subdivide(
    [
      [0, 0.78],
      [0.19, between(0.55, 0.66)],
      [0.41, 0.84],
      [0.76, 0.75],
      [0.9, between(0.54, 0.64)],
      [1, 0.7],
    ],
    random,
    2
  );
  const snowLine = summitY + between(0.065, 0.12);
  const faces = [
    ...facesBelow(distant, 1, '#1A2A43'),
    ...facesBelow(foothills, 1, '#263C58'),
    ...facesBelow(leftRidge, 1, '#3C5677'),
    ...facesBelow(right, 1, '#273C59'),
    ...facesBelow(leftRidge, snowLine, '#C4D5EB'),
    ...facesBelow(right, snowLine + 0.014, '#90AAC8'),
  ];

  const waypoints = slopes.map(([depth, position]) => {
    const y = summitY + (1 - summitY) * depth;
    const leftEdge = xAtHeight(left, y);
    const rightEdge = xAtHeight(right, y);
    return [leftEdge + (rightEdge - leftEdge) * (position + between(-0.04, 0.04)), y];
  });
  waypoints.push(summit);

  return { faces, waypoints };
}
