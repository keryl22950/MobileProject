import * as Location from 'expo-location';

export const weatherRefreshMs = 15 * 60 * 1000;
let cached = null;

export async function getMountainWeather(signal) {
  const permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted || signal.aborted) return null;
  if (cached && Date.now() < cached.expiresAt) return cached.code;

  const position =
    (await Location.getLastKnownPositionAsync({ maxAge: 15 * 60 * 1000, requiredAccuracy: 10000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low, mayShowUserSettingsDialog: false }));
  if (signal.aborted) return null;

  const { latitude, longitude } = position.coords;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(1)}&longitude=${longitude.toFixed(1)}&current=weather_code&forecast_days=1`;
  const response = await fetch(url, { signal });
  if (!response.ok) return null;
  const data = await response.json();
  const code = data.current?.weather_code;
  if (!Number.isInteger(code) || signal.aborted) return null;

  cached = { code, expiresAt: Date.now() + weatherRefreshMs };
  return code;
}
