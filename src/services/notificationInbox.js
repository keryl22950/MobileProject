import { collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { createPagedFeed } from './pagedFeed';

export function notificationFeed(uid) {
  return createPagedFeed(collection(db, 'users', uid, 'notifications'), 30);
}

export function markNotificationRead(uid, id) {
  return updateDoc(doc(db, 'users', uid, 'notifications', id), { readAt: serverTimestamp() });
}
