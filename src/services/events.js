import { addDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { subscriptionErrors } from './subscriptionErrors';
import {
  EVENTS,
  LEGACY_EVENTS,
  eventRef,
  eventsCollection,
  isLegacyEventId,
  legacyEventId,
  readEvent,
  subscribeToGroupEvents,
} from './eventStorage';

export async function createEvent({
  groupId,
  createdBy,
  name,
  recurring,
  recurrenceHours,
  durationHours,
  startedAt,
  dynamicTarget,
  adaptStep,
}) {
  const base = {
    name,
    recurring,
    recurrenceHours: recurring ? recurrenceHours : null,
    durationHours: recurring ? null : durationHours,
    dynamicTarget: !!(recurring && dynamicTarget),
    adaptStep: adaptStep ?? 10,
    createdBy,
    createdAt: serverTimestamp(),
  };

  if (recurring) {
    base.status = 'active';
    base.startedAt = startedAt;
  } else {
    base.status = 'pending';
    base.startedAt = null;
  }

  try {
    return (await addDoc(eventsCollection(groupId), base)).id;
  } catch (error) {
    // Les règles déployées avant la migration ne connaissent pas encore events.
    if (error.code !== 'permission-denied') throw error;
    return legacyEventId((await addDoc(eventsCollection(groupId, LEGACY_EVENTS), base)).id);
  }
}

export async function startEvent({ groupId, eventId }) {
  await updateDoc(eventRef(groupId, eventId), {
    status: 'active',
    startedAt: serverTimestamp(),
  });
}

export async function updateEvent({ groupId, eventId, changes }) {
  await updateDoc(eventRef(groupId, eventId), changes);
}

export async function deleteEvent({ groupId, eventId }) {
  await deleteDoc(eventRef(groupId, eventId));
}

export function subscribeToEvents(groupId, callback, onError) {
  return subscribeToGroupEvents(groupId, callback, onError);
}

export function subscribeToEvent(groupId, eventId, callback, onError, onMissing) {
  return onSnapshot(
    eventRef(groupId, eventId),
    (snap) => {
      if (snap.exists()) callback(readEvent(snap, isLegacyEventId(eventId) ? LEGACY_EVENTS : EVENTS));
      else if (!snap.metadata.fromCache) onMissing?.();
    },
    subscriptionErrors('événement', onError)
  );
}

// Calcule la période actuelle. Cas particuliers :
// - non récurrent pas encore démarré → null
// - récurrent dont la date de départ est dans le futur → { notStarted: true, periodEnd: <date de départ> }
export function getCurrentPeriod(event, at = new Date()) {
  if (!event || !event.startedAt) return null;
  const startedAt = event.startedAt.toDate ? event.startedAt.toDate() : new Date(event.startedAt);
  const periodLengthHours = event.recurring ? event.recurrenceHours : event.durationHours;
  const periodLengthMs = periodLengthHours * 60 * 60 * 1000;
  const atMs = at.getTime();
  if (
    !Number.isFinite(startedAt.getTime()) ||
    !Number.isFinite(atMs) ||
    !Number.isFinite(periodLengthMs) ||
    periodLengthMs <= 0
  ) {
    return null;
  }

  if (atMs < startedAt.getTime()) {
    return { periodKey: null, periodIndex: -1, periodStart: null, periodEnd: startedAt, notStarted: true };
  }

  if (!event.recurring) {
    return {
      periodKey: 'P0',
      periodIndex: 0,
      periodStart: startedAt,
      periodEnd: new Date(startedAt.getTime() + periodLengthMs),
    };
  }

  const elapsed = atMs - startedAt.getTime();
  const periodIndex = Math.floor(elapsed / periodLengthMs);
  const periodStart = new Date(startedAt.getTime() + periodIndex * periodLengthMs);
  return {
    periodKey: `P${periodIndex}`,
    periodIndex,
    periodStart,
    periodEnd: new Date(periodStart.getTime() + periodLengthMs),
  };
}

export function getActivityPeriod(event, at) {
  const period = getCurrentPeriod(event, at);
  return period && !period.notStarted && at >= period.periodStart && at < period.periodEnd ? period : null;
}
