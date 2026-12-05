import { Platform } from 'react-native';
import { CHALLENGE_PRESETS } from '../data/presets';
import {
  initialize,
  requestPermission,
  readRecords,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  SdkAvailabilityStatus,
  ExerciseType,
} from 'react-native-health-connect';

// Types d'exercice Health Connect → nos presets. On lit les valeurs depuis
// ExerciseType (ce sont des nombres) et on ignore les noms qui n'existeraient
// pas dans ta version de la librairie.
const typeToPreset = new Map(
  CHALLENGE_PRESETS.flatMap((preset) =>
    (preset.healthTypes ?? []).flatMap((name) =>
      ExerciseType?.[name] === undefined ? [] : [[ExerciseType[name], preset]]
    )
  )
);

const SOURCE_LABELS = {
  'com.garmin.android.apps.connectmobile': 'Garmin Connect',
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.fitbit.FitbitMobile': 'Fitbit',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.withings.wiscale2': 'Withings',
};

function toMeters(length) {
  if (!length) return 0;
  // Format de ta version de la librairie : { inMeters, inKilometers, ... }
  if (typeof length.inMeters === 'number') return length.inMeters;
  if (typeof length.inKilometers === 'number') return length.inKilometers * 1000;
  // Repli sur l'ancien format { value, unit }
  const v = length.value ?? 0;
  switch (length.unit) {
    case 'kilometers':
      return v * 1000;
    case 'miles':
      return v * 1609.344;
    case 'feet':
      return v * 0.3048;
    case 'inches':
      return v * 0.0254;
    default:
      return v;
  }
}

function sessionDistance(start, end, sessionOrigin, records) {
  const byOrigin = new Map();
  const maxDuration = Math.max((end - start) * 2, 10 * 60 * 1000);
  for (const record of records) {
    const recordStart = Date.parse(record.startTime);
    const recordEnd = Date.parse(record.endTime);
    const duration = recordEnd - recordStart;
    const from = Math.max(start.getTime(), recordStart);
    const to = Math.min(end.getTime(), recordEnd);
    const meters = toMeters(record.distance);
    if (!(duration > 0 && duration <= maxDuration && to > from && Number.isFinite(meters) && meters > 0)) continue;
    const origin = record.metadata?.dataOrigin ?? '';
    if (!byOrigin.has(origin)) byOrigin.set(origin, []);
    byOrigin.get(origin).push({ from, to, metersPerMs: meters / duration });
  }
  const candidates = [];
  for (const [origin, intervals] of byOrigin) {
    let coveredUntil = -Infinity;
    let coverage = 0;
    let meters = 0;
    // N’ajoute qu’une fois chaque portion de temps, même si une source
    // fournit des échantillons qui chevauchent un relevé récapitulatif.
    intervals.sort((a, b) => a.from - b.from || b.to - a.to);
    for (const { from, to, metersPerMs } of intervals) {
      const uncovered = to - Math.max(from, coveredUntil);
      if (uncovered <= 0) continue;
      coverage += uncovered;
      meters += metersPerMs * uncovered;
      coveredUntil = to;
    }
    candidates.push({ origin, coverage, meters });
  }
  const ownSource = sessionOrigin && candidates.find(({ origin }) => origin === sessionOrigin);
  const best = ownSource || candidates.sort((a, b) => b.coverage - a.coverage || a.origin.localeCompare(b.origin))[0];
  return best ? best.meters / 1000 : null;
}

function distanceFromLaps(laps, start, end) {
  if (!laps?.length) return null;
  const intervals = laps
    .map((lap) => ({ from: Date.parse(lap.startTime), to: Date.parse(lap.endTime), meters: toMeters(lap.length) }))
    .sort((a, b) => a.from - b.from);
  let lastEnd = start;
  let coverage = 0;
  let meters = 0;
  for (const { from, to, meters: length } of intervals) {
    if (!(from >= lastEnd && to > from && to <= end && Number.isFinite(length) && length > 0)) return null;
    coverage += to - from;
    meters += length;
    lastEnd = to;
  }
  // Quelques tours isolés ne représentent pas la distance de la séance entière.
  return coverage >= (end - start) * 0.9 ? meters / 1000 : null;
}

function sameSession(a, b) {
  if (a.id === b.id) return true;
  if (!a.origin || !b.origin || a.origin === b.origin || a.presetId !== b.presetId) return false;
  const overlap = Math.min(a.endTime, b.endTime) - Math.max(a.startTime, b.startTime);
  return (
    Math.abs(a.startTime - b.startTime) <= 60000 &&
    Math.abs(a.endTime - b.endTime) <= 60000 &&
    overlap >= 0.9 * Math.max(a.endTime - a.startTime, b.endTime - b.startTime)
  );
}

export async function ensureHealthConnectReady({ allowStepsOnly = false } = {}) {
  if (Platform.OS !== 'android') {
    throw new Error("L'import depuis une montre est disponible uniquement sur Android pour l'instant.");
  }

  const status = await getSdkStatus();
  if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
    throw new Error(
      "Health Connect n'est pas disponible. Installe ou mets à jour l'application « Health Connect » depuis le Play Store."
    );
  }
  const ok = await initialize();
  if (!ok) throw new Error("Impossible d'initialiser Health Connect.");

  const permissions = await getGrantedPermissions();
  const prior = healthAccess(permissions);
  const access =
    (prior.hasExercise && prior.hasDistance) || (allowStepsOnly && prior.hasSteps && !prior.hasExercise)
      ? prior
      : healthAccess(
          await requestPermission([
            { accessType: 'read', recordType: 'ExerciseSession' },
            { accessType: 'read', recordType: 'Distance' },
          ])
        );
  if (!access.hasExercise && !allowStepsOnly) {
    throw new Error("Permission refusée : l'accès aux séances d'exercice est nécessaire.");
  }

  // Sans la permission Distance, les séances s'affichent mais sans distance : on le signale.
  return access;
}

function healthAccess(granted) {
  const canRead = (type) =>
    granted.some((permission) => permission.recordType === type && permission.accessType !== 'write');
  return { hasExercise: canRead('ExerciseSession'), hasDistance: canRead('Distance'), hasSteps: canRead('Steps') };
}

export async function getHealthConnectAccess() {
  if (
    Platform.OS !== 'android' ||
    (await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE ||
    !(await initialize())
  ) {
    return healthAccess([]);
  }
  return healthAccess(await getGrantedPermissions());
}

export async function requestStepsPermission() {
  const granted = await requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
  return healthAccess(granted).hasSteps;
}

export async function readHealthSteps({ start, end }) {
  if (!(start < end)) return 0;
  const total = await aggregateRecord({ recordType: 'Steps', ...dateFilter(start, end) });
  const count = total?.COUNT_TOTAL;
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

async function readAllRecords(type, filter) {
  const records = [];
  const seen = new Set();
  let pageToken;
  do {
    const page = await readRecords(type, pageToken ? { ...filter, pageToken } : filter);
    records.push(...(page.records || []));
    pageToken = page.pageToken;
    if (pageToken && seen.has(pageToken)) throw new Error('Health Connect a renvoyé la même page. Réessaie.');
    if (pageToken) seen.add(pageToken);
  } while (pageToken);
  return records;
}

function dateFilter(start, end) {
  return {
    timeRangeFilter: {
      operator: 'between',
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
    },
  };
}

async function readExerciseRanges(start, end) {
  const pending = [[start, end]];
  const records = [];
  let splits = 0;
  let incomplete = false;
  while (pending.length) {
    const [from, to] = pending.pop();
    try {
      records.push(...(await readAllRecords('ExerciseSession', dateFilter(from, to))));
    } catch (error) {
      // AndroidX peut rejeter toute une plage à cause d’un relevé de durée nulle.
      if (!/startTime must be before endTime/i.test(error?.message ?? '')) throw error;
      if (to - from <= 60_000 || splits >= 24) {
        incomplete = true;
      } else {
        const midpoint = from + Math.floor((to - from) / 2);
        pending.push([from, midpoint], [midpoint, to]);
        splits++;
      }
    }
  }
  return { records, incomplete };
}

// Séances des `days` derniers jours, tous appareils confondus, dédoublonnées.
export async function readRecentSessions({ days = 7, hasDistance = false, notBefore = 0 } = {}) {
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('Choisis une période de 1 à 30 jours.');
  const now = Date.now();
  const since = Math.max(notBefore, now - days * 24 * 60 * 60 * 1000);
  if (since >= now) return { sessions: [], incomplete: false, distancesUnavailable: false };
  const { records: exercises, incomplete } = await readExerciseRanges(since, now);
  let distances = [];
  let distanceReadFailed = false;
  const importable = exercises.filter((entry) => {
    const end = Date.parse(entry.endTime);
    return typeToPreset.has(entry.exerciseType) && end <= now && end > Date.parse(entry.startTime);
  });
  if (hasDistance && importable.some((entry) => typeToPreset.get(entry.exerciseType).unit === 'km')) {
    try {
      distances = await readAllRecords('Distance', dateFilter(since, now));
    } catch {
      distanceReadFailed = true;
    }
  }

  const sessions = [];
  for (const s of importable) {
    const preset = typeToPreset.get(s.exerciseType);
    const start = new Date(s.startTime);
    const end = new Date(s.endTime);
    const origin = s.metadata?.dataOrigin;
    let distanceKm = preset.unit === 'km' ? sessionDistance(start, end, origin, distances) : null;
    let distanceMethod = distanceKm === null ? null : 'records';
    if (preset.unit === 'km' && distanceKm === null) {
      distanceKm = distanceFromLaps(s.laps, start.getTime(), end.getTime());
      if (distanceKm !== null) distanceMethod = 'laps';
    }
    if (preset.unit === 'km' && distanceKm === null && hasDistance && origin) {
      try {
        // Une lecture agrégée sur la seule application de la séance évite
        // d’ajouter les déplacements quotidiens enregistrés par d’autres apps.
        const total = await aggregateRecord({
          recordType: 'Distance',
          ...dateFilter(start, end),
          dataOriginFilter: [origin],
        });
        const meters = toMeters(total?.DISTANCE);
        if (Number.isFinite(meters) && meters > 0) {
          distanceKm = meters / 1000;
          distanceMethod = 'aggregate';
        }
      } catch {
        distanceReadFailed = true;
      }
    }
    sessions.push({
      id: s.metadata?.id || s.startTime,
      presetId: preset.id,
      unit: preset.unit,
      origin,
      startTime: start,
      endTime: end,
      durationMin: Math.max(0.01, Number(((end - start) / 60000).toFixed(2))),
      distanceKm,
      distanceMethod,
      sourceLabel: SOURCE_LABELS[origin] || 'Autre application',
    });
  }

  // L’identifiant ne change pas selon la permission Distance ou l’ordre des pages.
  sessions.sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));
  const clusters = [];
  for (const session of sessions) {
    const cluster = clusters.find((entries) => entries.every((entry) => sameSession(entry, session)));
    if (cluster) cluster.push(session);
    else clusters.push([session]);
  }
  const unique = clusters.reverse().map((entries) => {
    const [first] = entries;
    const representative = entries.find((entry) => entry.distanceKm !== null) || first;
    const { presetId, unit, sourceLabel, distanceKm, distanceMethod, durationMin } = representative;
    return {
      id: first.id,
      recordIds: [...new Set(entries.map((entry) => entry.id))],
      startTime: first.startTime,
      endTime: representative.endTime,
      presetId,
      unit,
      sourceLabel,
      distanceKm,
      distanceMethod,
      durationMin,
    };
  });
  return {
    sessions: unique,
    incomplete,
    distancesUnavailable: distanceReadFailed && unique.some((s) => s.unit === 'km' && s.distanceKm === null),
  };
}
