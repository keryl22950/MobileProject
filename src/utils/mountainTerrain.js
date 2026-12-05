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
  [0.92, 0.14],
  [0.8, 0.51],
  [0.68, 0.27],
  [0.55, 0.71],
  [0.42, 0.39],
  [0.29, 0.7],
  [0.16, 0.43],
];

export function createMountainTerrain(seed, periodIndex) {
  const eventRandom = randomFor(seed);
  const random = randomFor(`${seed}:${periodIndex}`);
  const between = (min, max) => min + (max - min) * random();
  const startsOnLeft = eventRandom() < 0.5;
  const leftSummit = periodIndex % 2 === 0 ? startsOnLeft : !startsOnLeft;
  const summitX = leftSummit ? between(0.36, 0.47) : between(0.59, 0.75);
  const summitY = between(0.18, 0.33);
  const leftFoot = between(0.055, 0.13);
  const rightFoot = between(0.9, 0.98);
  const baseY = 1;
  const ridgeFoot = summitX + between(0.04, 0.13);
  const snow = between(0.19, 0.31);
  const flankAt = (foot, depth) => summitX + (foot - summitX) * depth;
  const heightAt = (depth) => summitY + (baseY - summitY) * depth;
  const snowY = heightAt(snow);
  const snowRidge = flankAt(ridgeFoot, snow);
  const snowRight = flankAt(rightFoot, snow);
  const backLeftX = between(0.19, 0.33);
  const backLeftY = between(0.41, 0.58);

  const faces = [
    { x: between(0.73, 0.89), y: between(0.39, 0.67), left: 0.45, right: 1, baseY, color: '#202F47' },
    { x: backLeftX, y: backLeftY, left: 0, right: 0.62, baseY, color: '#19273D' },
    { x: backLeftX, y: backLeftY, left: 0, right: backLeftX + 0.08, baseY, color: '#253650' },
    { x: summitX, y: summitY, left: leftFoot, right: rightFoot, baseY, color: '#253852' },
    { x: summitX, y: summitY, left: leftFoot, right: ridgeFoot, baseY, color: '#354F70' },
    { x: between(0.23, 0.34), y: between(0.62, 0.73), left: 0.02, right: 0.53, baseY, color: '#293E5A' },
    { x: summitX, y: summitY, left: flankAt(leftFoot, snow), right: snowRight, baseY: snowY, color: '#90A8C6' },
    { x: summitX, y: summitY, left: flankAt(leftFoot, snow), right: snowRidge, baseY: snowY, color: '#C4D5EB' },
    {
      x: (snowRidge + snowRight) / 2,
      y: snowY + 0.04,
      left: snowRidge,
      right: snowRight,
      baseY: snowY,
      color: '#90A8C6',
    },
  ];

  const waypoints = slopes.map(([depth, position]) => {
    const left = flankAt(leftFoot, depth);
    const right = flankAt(rightFoot, depth);
    return [left + (right - left) * (position + between(-0.04, 0.04)), heightAt(depth)];
  });
  waypoints.push([summitX, summitY]);

  return { faces, waypoints };
}
