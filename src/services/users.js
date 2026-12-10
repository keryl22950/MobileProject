import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  getDocsFromServer,
  getCountFromServer,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { createPagedFeed, matchingPreview } from './pagedFeed';
import { subscriptionErrors } from './subscriptionErrors';
import { isStepActivity } from '../utils/activityTrends';

export async function getUserDisplayName(uid) {
  return (await getDoc(doc(db, 'users', uid))).data()?.displayName ?? null;
}

export function subscribeToUserProfile(uid, onChange, onError) {
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => onChange(snapshot.data() ?? null),
    subscriptionErrors('profil', onError)
  );
}

export async function upsertUserProfile({ uid, displayName }) {
  await setDoc(
    doc(db, 'users', uid),
    {
      displayName,
      nameLower: displayName.toLowerCase(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function removeFriend({ uid, friendUid }) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', uid, 'friends', friendUid));
  batch.delete(doc(db, 'users', friendUid, 'friends', uid));
  await batch.commit();
}

export async function searchUsersByName(prefix) {
  const lower = prefix.trim().toLowerCase();
  if (!lower) return [];
  const q = query(
    collection(db, 'users'),
    where('nameLower', '>=', lower),
    where('nameLower', '<=', lower + '\uf8ff'),
    limit(20)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addFriend({ uid, friendUid }) {
  await setDoc(doc(db, 'users', uid, 'friends', friendUid), { addedAt: serverTimestamp() });
}

export function subscribeToFriends(uid, callback, onError) {
  let revision = 0;
  const report = subscriptionErrors('amis', onError);
  const unsubscribe = onSnapshot(
    collection(db, 'users', uid, 'friends'),
    async (snap) => {
      const current = ++revision;
      const friendIds = snap.docs.map((d) => d.id);
      try {
        const profiles = await Promise.all(
          friendIds.map(async (fid) => {
            const userSnap = await getDoc(doc(db, 'users', fid));
            return userSnap.exists() ? { id: fid, ...userSnap.data() } : { id: fid, displayName: '?' };
          })
        );
        if (current === revision) callback(profiles);
      } catch (error) {
        if (current === revision) report(error);
      }
    },
    report
  );
  return () => {
    revision++;
    unsubscribe();
  };
}

export function subscribeToFriendship(uid, friendUid, callback) {
  return onSnapshot(
    doc(db, 'users', uid, 'friends', friendUid),
    (snapshot) => callback(snapshot.exists()),
    subscriptionErrors('relation d’amitié')
  );
}

export function subscribeToUserStats(uid, callback, onError) {
  return onSnapshot(
    collection(db, 'users', uid, 'stats'),
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    subscriptionErrors('statistiques du profil', onError)
  );
}

export async function getImportedExternalIds(uid) {
  const snap = await getDocs(query(collection(db, 'users', uid, 'activities'), where('imported', '==', true)));
  return new Set(
    snap.docs.flatMap((entry) => {
      const { externalId, externalIds = [] } = entry.data();
      return [externalId || entry.id, ...externalIds];
    })
  );
}

export async function getRecentProfileActivities(uid, since) {
  const snap = await getDocsFromServer(
    query(collection(db, 'users', uid, 'activities'), where('createdAt', '>=', since))
  );
  return snap.docs.map((entry) => ({ ...entry.data(), id: entry.id }));
}

export function getUserActivityFeed(uid, pageSize = 50) {
  return createPagedFeed(collection(db, 'users', uid, 'activities'), pageSize);
}

export function getRecentNonStepActivities(uid) {
  return matchingPreview(getUserActivityFeed(uid, 24), (item) => !isStepActivity(item), 3);
}

export function subscribeToProfileActivityRange(uid, start, end, callback, onError) {
  const activities = collection(db, 'users', uid, 'activities');
  const range = query(activities, where('createdAt', '>=', start), where('createdAt', '<', end));
  return onSnapshot(
    range,
    (snapshot) => callback(snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }))),
    subscriptionErrors('graphiques d’activité', onError)
  );
}

export async function getUserActivityCount(uid) {
  const snapshot = await getCountFromServer(collection(db, 'users', uid, 'activities'));
  return snapshot.data().count;
}
