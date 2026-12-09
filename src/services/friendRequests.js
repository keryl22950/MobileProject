import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

const requestRef = (uid, sender) => doc(db, 'users', uid, 'friendRequests', sender);
const friendship = (uid, friend) => doc(db, 'users', uid, 'friends', friend);

export async function sendFriendRequest({ uid, friendUid, displayName }) {
  if (uid === friendUid) throw new Error('Choisis un autre profil.');
  return runTransaction(db, async (transaction) => {
    const request = requestRef(friendUid, uid);
    const existing = await transaction.get(request);
    const friend = await transaction.get(friendship(uid, friendUid));
    if (existing.exists() || friend.exists()) return false;
    transaction.set(request, { senderId: uid, senderName: displayName, createdAt: serverTimestamp() });
    return true;
  });
}

export function subscribeToFriendRequests(uid, onChange, onError) {
  return onSnapshot(
    query(collection(db, 'users', uid, 'friendRequests'), orderBy('createdAt', 'desc')),
    (snapshot) => onChange(snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }))),
    onError
  );
}

export function acceptFriendRequest(uid, sender) {
  return runTransaction(db, async (transaction) => {
    const request = requestRef(uid, sender);
    const reverse = requestRef(sender, uid);
    if (!(await transaction.get(request)).exists()) return false;
    const hasReverse = (await transaction.get(reverse)).exists();
    transaction.set(friendship(uid, sender), { addedAt: serverTimestamp() });
    transaction.set(friendship(sender, uid), { addedAt: serverTimestamp() });
    transaction.delete(request);
    if (hasReverse) transaction.delete(reverse);
    return true;
  });
}

export function dismissFriendRequest(uid, sender) {
  return deleteDoc(requestRef(uid, sender));
}
