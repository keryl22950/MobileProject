import { collection, doc, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';
import { subscriptionErrors } from './subscriptionErrors';

export const EVENTS = 'events';
export const LEGACY_EVENTS = 'groupements';
const legacyPrefix = 'legacy:';

export const legacyEventId = (id) => legacyPrefix + id;
export const isLegacyEventId = (id) => id.startsWith(legacyPrefix);
export const originalEventId = (id) => (isLegacyEventId(id) ? id.slice(legacyPrefix.length) : id);

export function eventsCollection(groupId, source = EVENTS) {
  return collection(db, 'groups', groupId, source);
}

export function eventRef(groupId, id) {
  const source = isLegacyEventId(id) ? LEGACY_EVENTS : EVENTS;
  return doc(eventsCollection(groupId, source), originalEventId(id));
}

export function readEvent(snapshot, source) {
  const id = source === LEGACY_EVENTS ? legacyEventId(snapshot.id) : snapshot.id;
  return { ...snapshot.data(), id };
}

export async function readGroupEvents(groupId, read = getDocs) {
  const [current, legacy] = await Promise.all([
    read(eventsCollection(groupId)).catch((error) => {
      if (error.code === 'permission-denied') return null;
      throw error;
    }),
    read(eventsCollection(groupId, LEGACY_EVENTS)),
  ]);
  return [
    ...(current?.docs ?? []).map((entry) => readEvent(entry, EVENTS)),
    ...legacy.docs.map((entry) => readEvent(entry, LEGACY_EVENTS)),
  ];
}

export function subscribeToGroupEvents(groupId, callback, onError) {
  const snapshots = new Map();
  const reportError = subscriptionErrors('événements', onError);
  const time = (event) => event.createdAt?.toMillis?.() ?? (new Date(event.createdAt).getTime() || 0);
  const unsubscribers = [EVENTS, LEGACY_EVENTS].map((source) =>
    onSnapshot(
      query(eventsCollection(groupId, source), orderBy('createdAt', 'desc')),
      (snapshot) => {
        snapshots.set(
          source,
          snapshot.docs.map((entry) => readEvent(entry, source))
        );
        callback([...snapshots.values()].flat().sort((a, b) => time(b) - time(a)));
      },
      (error) => {
        if (source !== EVENTS || error.code !== 'permission-denied') reportError(error);
      }
    )
  );
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}
