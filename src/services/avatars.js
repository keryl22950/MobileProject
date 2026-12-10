import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { getAvatarPreset } from '../data/avatarPresets';

export async function setProfileAvatar(uid, preset) {
  if (preset !== null && !getAvatarPreset(preset)) throw new Error('Cet avatar est indisponible.');
  await updateDoc(doc(db, 'users', uid), { avatarPreset: preset });
}
