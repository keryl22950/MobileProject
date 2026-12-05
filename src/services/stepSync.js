import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPreset } from '../data/presets';
import { completedStepWindows, currentStepWindow } from '../utils/stepDays';
import { readHealthSteps } from './healthConnect';
import { savePendingActivity } from './pendingActivities';
import { getRecentProfileActivities } from './users';

const day = 86_400_000;
const keyFor = (uid) => `health-auto-steps:${encodeURIComponent(uid)}`;

export async function stepSyncEnabledAt(uid) {
  const timestamp = Number(await AsyncStorage.getItem(keyFor(uid)));
  return timestamp > 0 && Number.isFinite(timestamp) ? timestamp : null;
}

export function setStepSyncEnabled(uid, enabled) {
  return enabled ? AsyncStorage.setItem(keyFor(uid), String(Date.now())) : AsyncStorage.removeItem(keyFor(uid));
}

export function readTodaySteps() {
  return readHealthSteps(currentStepWindow());
}

export async function prepareStepActivities(uid, userName, enabledAt, now = new Date()) {
  const since = new Date(Math.max(enabledAt, +now - 30 * day));
  const windows = completedStepWindows(since, now);
  if (!windows.length) return [];
  const existing = new Set((await getRecentProfileActivities(uid, since)).map((item) => item.id));
  const preset = getPreset('steps');
  const activities = [];
  for (const window of windows) {
    if (existing.has(window.id)) continue;
    let value;
    try {
      value = await readHealthSteps(window);
    } catch {
      // Une autre journée peut rester lisible. Ce jour sera réessayé à la prochaine ouverture.
      continue;
    }
    if (!value) continue;
    const date = new Date(window.end.getTime() - 1);
    activities.push({
      date,
      async save() {
        if ((await stepSyncEnabledAt(uid)) !== enabledAt) return false;
        return savePendingActivity({
          uid,
          userName,
          activityId: window.id,
          externalId: window.id,
          presetId: preset.id,
          label: preset.label,
          icon: preset.icon,
          unit: preset.unit,
          source: 'Health Connect',
          value,
          date,
          endedAt: window.end,
          autoAssign: true,
        });
      },
    });
  }
  return activities;
}
