import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPreset, suggestedHealthValue } from '../data/presets';
import { getHealthConnectAccess, readRecentSessions } from './healthConnect';
import { savePendingActivity } from './pendingActivities';
import { getRecentProfileActivities } from './users';
import { prepareStepActivities, stepSyncEnabledAt } from './stepSync';

const day = 86_400_000;
const keyFor = (uid) => `health-auto-sync:${encodeURIComponent(uid)}`;
const scanKeyFor = (uid, enabledAt) => `${keyFor(uid)}:scan:${enabledAt}`;
const inProgress = new Map();
const millis = (value) => value?.toMillis?.() ?? new Date(value).getTime();

export async function healthAutoSyncEnabledAt(uid) {
  const value = Number(await AsyncStorage.getItem(keyFor(uid)));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function setHealthAutoSyncEnabled(uid, enabled) {
  if (enabled) {
    if (!(await healthAutoSyncEnabledAt(uid))) await AsyncStorage.setItem(keyFor(uid), String(Date.now()));
  } else {
    const previous = await healthAutoSyncEnabledAt(uid);
    await AsyncStorage.removeItem(keyFor(uid));
    if (previous) await AsyncStorage.removeItem(scanKeyFor(uid, previous));
  }
}

export function newHealthSessions(sessions, activities) {
  const imported = new Set(
    activities
      .filter((entry) => entry.imported)
      .flatMap((entry) => [entry.externalId || entry.id, ...(entry.externalIds ?? [])])
  );
  const gps = activities.filter((entry) => entry.source === 'GPS ChallengeApp' && entry.endedAt);
  return sessions.filter((session) => {
    if (session.recordIds.some((id) => imported.has(`hc_${id}`))) return false;
    const start = millis(session.startTime);
    const end = millis(session.endTime);
    return !gps.some((entry) => {
      if (entry.presetId !== session.presetId) return false;
      const from = millis(entry.createdAt);
      const to = millis(entry.endedAt);
      const overlap = Math.min(end, to) - Math.max(start, from);
      return overlap > 0 && overlap >= 0.85 * Math.max(end - start, to - from);
    });
  });
}

export function saveHealthSession({ uid, userName, session, value }) {
  const preset = getPreset(session.presetId);
  const activityId = `hc_${session.id}`;
  return savePendingActivity({
    uid,
    userName,
    activityId,
    autoAssign: true,
    presetId: preset.id,
    label: preset.label,
    icon: preset.icon,
    unit: preset.unit,
    value,
    date: session.startTime,
    endedAt: session.endTime,
    externalId: activityId,
    externalIds: session.recordIds.map((id) => `hc_${id}`),
    source: session.sourceLabel,
    durationMin: session.durationMin,
  });
}

async function prepareWorkouts(uid, userName, enabledAt, hasDistance, now) {
  const scanKey = scanKeyFor(uid, enabledAt);
  const previous = Number(await AsyncStorage.getItem(scanKey));
  // Recouvrir les deux derniers jours pour retrouver les synchronisations tardives de la montre.
  const since = Math.max(enabledAt, now - 30 * day, previous - 2 * day);
  const result = await readRecentSessions({ days: 30, notBefore: since, hasDistance });
  const candidates = result.sessions.filter((session) => session.startTime.getTime() >= since);
  const history = candidates.length ? await getRecentProfileActivities(uid, new Date(since - day)) : [];
  const activities = [];
  for (const session of newHealthSessions(candidates, history)) {
    const value = suggestedHealthValue(session, getPreset(session.presetId));
    if (!value) continue;
    activities.push({
      date: session.startTime,
      workout: true,
      async save() {
        if ((await healthAutoSyncEnabledAt(uid)) !== enabledAt) return false;
        return saveHealthSession({ uid, userName, session, value });
      },
    });
  }
  return {
    activities,
    async advance() {
      if (!result.incomplete && !result.distancesUnavailable && (await healthAutoSyncEnabledAt(uid)) === enabledAt) {
        await AsyncStorage.setItem(scanKey, String(now));
      }
    },
  };
}

async function sync(uid, userName) {
  const [enabledAt, stepsEnabledAt] = await Promise.all([healthAutoSyncEnabledAt(uid), stepSyncEnabledAt(uid)]);
  if (!enabledAt && !stepsEnabledAt) return 0;
  const access = await getHealthConnectAccess();
  const now = Date.now();
  const [workouts, steps] = await Promise.allSettled([
    enabledAt && access.hasExercise ? prepareWorkouts(uid, userName, enabledAt, access.hasDistance, now) : null,
    stepsEnabledAt && access.hasSteps ? prepareStepActivities(uid, userName, stepsEnabledAt, new Date(now)) : [],
  ]);
  const activities = [...(workouts.value?.activities ?? []), ...(steps.value ?? [])].sort((a, b) => a.date - b.date);
  let issue = workouts.reason ?? steps.reason;
  let workoutFailed = false;
  let added = 0;
  for (const activity of activities) {
    try {
      if (await activity.save()) added++;
    } catch (error) {
      workoutFailed ||= Boolean(activity.workout);
      issue ??= error;
    }
  }
  if (!workoutFailed) await workouts.value?.advance();
  if (issue) throw issue;
  return added;
}

export function syncHealthActivities(uid, userName) {
  if (inProgress.has(uid)) return inProgress.get(uid);
  const syncing = sync(uid, userName).finally(() => inProgress.delete(uid));
  inProgress.set(uid, syncing);
  return syncing;
}
