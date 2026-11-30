import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { eventRef } from './eventStorage';
import { createPagedFeed } from './pagedFeed';
import { subscriptionErrors } from './subscriptionErrors';

function challengesCol(groupId, eventId) {
  return collection(eventRef(groupId, eventId), 'challenges');
}
function challengeDoc(groupId, eventId, challengeId) {
  return doc(eventRef(groupId, eventId), 'challenges', challengeId);
}
function challengeSubCollection(groupId, eventId, challengeId, ...segments) {
  return collection(challengeDoc(groupId, eventId, challengeId), ...segments);
}

export async function createChallenge({ groupId, eventId, createdBy, presetId, label, icon, unit, target }) {
  const ref = await addDoc(challengesCol(groupId, eventId), {
    presetId,
    label,
    icon,
    unit,
    target,
    createdBy,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateChallenge({ groupId, eventId, challengeId, changes }) {
  await updateDoc(challengeDoc(groupId, eventId, challengeId), changes);
}

// Le document disparaît immédiatement. La fonction serveur nettoie ensuite ses descendants.
export async function deleteChallenge({ groupId, eventId, challengeId }) {
  await deleteDoc(challengeDoc(groupId, eventId, challengeId));
}

export function subscribeToChallenges(groupId, eventId, callback, onError) {
  const q = query(challengesCol(groupId, eventId), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    subscriptionErrors('challenges', onError)
  );
}

export function subscribeToChallenge(groupId, eventId, challengeId, callback, onError) {
  return onSnapshot(
    challengeDoc(groupId, eventId, challengeId),
    (snap) => {
      if (snap.exists()) callback({ id: snap.id, ...snap.data() });
    },
    subscriptionErrors('challenge', onError)
  );
}

export function subscribeToProgress(groupId, eventId, challengeId, periodKey, callback, onError) {
  const q = query(
    challengeSubCollection(groupId, eventId, challengeId, 'periods', periodKey, 'progress'),
    orderBy('value', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    subscriptionErrors('progression', onError)
  );
}

export function subscribeToCumulative(groupId, eventId, challengeId, callback, onError) {
  const q = query(challengeSubCollection(groupId, eventId, challengeId, 'cumulative'), orderBy('value', 'desc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    subscriptionErrors('cumul', onError)
  );
}

// Le fil des activités individuelles d'un challenge, pour une période donnée
// (avec leur date) — affiché dans ChallengeScreen.
export function getChallengeActivityFeed(groupId, eventId, challengeId, periodKey) {
  return createPagedFeed(challengeSubCollection(groupId, eventId, challengeId, 'periods', periodKey, 'activities'), 50);
}
