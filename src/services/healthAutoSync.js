import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPreset, suggestedHealthValue } from '../data/presets';
import { getHealthConnectAccess, readRecentSessions } from './healthConnect';
import { savePendingActivity } from './pendingActivities';
import { getRecentProfileActivities } from './users';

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

async function sync(uid, userName) {
  const enabledAt = await healthAutoSyncEnabledAt(uid);
  if (!enabledAt) return 0;
  const access = await getHealthConnectAccess();
  if (!access.hasExercise) return 0;
  const now = Date.now();
  const scanKey = scanKeyFor(uid, enabledAt);
  const previous = Number(await AsyncStorage.getItem(scanKey));
  // Recouvrir les deux derniers jours pour retrouver les synchronisations tardives de la montre.
  const since = Math.max(enabledAt, now - 30 * day, previous - 2 * day);
  const result = await readRecentSessions({ days: 30, notBefore: since, hasDistance: access.hasDistance });
  const candidates = result.sessions.filter((session) => session.startTime.getTime() >= since);
  const history = candidates.length ? await getRecentProfileActivities(uid, new Date(since - day)) : [];
  let added = 0;
  let failed = false;
  for (const session of newHealthSessions(candidates, history).sort((a, b) => a.startTime - b.startTime)) {
    if ((await healthAutoSyncEnabledAt(uid)) !== enabledAt) return added;
    const value = suggestedHealthValue(session, getPreset(session.presetId));
    if (!value) continue;
    try {
      if (await saveHealthSession({ uid, userName, session, value })) added++;
    } catch {
      failed = true;
    }
  }
  if (
    !failed &&
    !result.incomplete &&
    !result.distancesUnavailable &&
    (await healthAutoSyncEnabledAt(uid)) === enabledAt
  ) {
    await AsyncStorage.setItem(scanKey, String(now));
  }
  return added;
}

export function syncHealthActivities(uid, userName) {
  if (inProgress.has(uid)) return inProgress.get(uid);
  const syncing = sync(uid, userName).finally(() => inProgress.delete(uid));
  inProgress.set(uid, syncing);
  return syncing;
}
