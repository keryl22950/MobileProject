const sunriseHour = 7;
const sunsetHour = 21;

export function getMountainLighting(now) {
  const hour = now.getHours();
  return hour >= sunriseHour && hour < sunsetHour ? 'day' : 'night';
}

export function getNextMountainLightingChange(now) {
  const next = new Date(now.getTime());
  const hour = now.getHours();
  if (hour >= sunsetHour) next.setDate(next.getDate() + 1);
  next.setHours(getMountainLighting(now) === 'day' ? sunsetHour : sunriseHour, 0, 0, 0);
  return next;
}
