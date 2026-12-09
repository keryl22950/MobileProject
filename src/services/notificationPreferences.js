import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export const notificationCategories = {
  deadlines: 'Rappels d’échéance',
  results: 'Résultats',
  mentions: 'Mentions dans les groupes',
  friends: 'Demandes d’amis',
  invitations: 'Invitations de groupe',
};

const preferences = (uid) => doc(db, 'users', uid, 'settings', 'notifications');
export function subscribeToNotificationPreferences(uid, onChange, onError) {
  return onSnapshot(preferences(uid), (snapshot) => onChange(snapshot.data() ?? {}), onError);
}

export async function saveNotificationPreference(uid, category, enabled) {
  if (!Object.hasOwn(notificationCategories, category) || typeof enabled !== 'boolean') {
    throw new Error('Préférence inconnue.');
  }
  await setDoc(preferences(uid), { [category]: enabled }, { merge: true });
}
