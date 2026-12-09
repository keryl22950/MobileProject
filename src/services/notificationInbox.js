import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, startAt, Timestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { createPagedFeed } from './pagedFeed';

const alertsFor = (uid) => collection(db, 'users', uid, 'notifications');

export function notificationFeed(uid) {
  return createPagedFeed(alertsFor(uid), 30);
}

export function subscribeToNewAlerts(uid, seenAt, onChange, onError) {
  const ordered = query(alertsFor(uid), orderBy('createdAt'));
  // Keep the millisecond containing the cursor so fractional timestamps can be compared locally.
  const recent = seenAt ? query(ordered, startAt(Timestamp.fromMillis(Math.floor(seenAt)))) : ordered;
  return onSnapshot(
    recent,
    (snapshot) => onChange(snapshot.docs.map((entry) => entry.data({ serverTimestamps: 'estimate' }))),
    onError
  );
}

export function markNotificationRead(uid, id) {
  return updateDoc(doc(db, 'users', uid, 'notifications', id), { readAt: serverTimestamp() });
}
