const sunriseHour = 7;
const sunsetHour = 21;

export function getMountainLighting(now) {
  const hour = now.getHours();
  return hour >= sunriseHour && hour < sunsetHour ? 'day' : 'night';
}

export function getNextMountainLightingChange(now) {
  const cutoffs = [7, 7.5, 10, 19, 20.5, 21];
  const minutes = now.getHours() * 60 + now.getMinutes();
  const cutoff = cutoffs.find((hour) => hour * 60 > minutes);
  const next = new Date(now.getTime());
  if (cutoff === undefined) next.setDate(next.getDate() + 1);
  const hour = cutoff ?? sunriseHour;
  next.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
  return next;
}

export function getMountainScene(now, weatherCode) {
  const lighting = getMountainLighting(now) === 'day' ? 'jour' : 'nuit';
  if ([45, 48].includes(weatherCode)) return `brouillard-${lighting}`;
  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) return `neige-${lighting}`;
  if ([95, 96, 99].includes(weatherCode)) return `tonnerre-${lighting}`;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) return `pluie-${lighting}`;
  if ([2, 3].includes(weatherCode)) return `couvert-${lighting}`;

  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour < sunriseHour || hour >= sunsetHour) return 'nuit';
  if (hour < 7.5) return 'lever-soleil';
  if (hour < 10) return 'matin';
  if (hour >= 20.5) return 'coucher-soleil';
  if (hour >= 19) return 'soiree';
  return 'jour';
}
