import AsyncStorage from '@react-native-async-storage/async-storage';
import { EmailAuthProvider, reauthenticateWithCredential, signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './firebase';
import { setHealthAutoSyncEnabled } from './healthAutoSync';
import { setStepSyncEnabled } from './stepSync';
import { notificationBadgeKey } from '../utils/notificationBadge';

export async function requestAccountDeletion(password) {
  const user = auth.currentUser;
  if (!user) throw new Error('Reconnecte-toi à ton compte.');
  if (!user.isAnonymous) {
    if (!user.email || !password) throw new Error('Confirme ton mot de passe.');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    await user.getIdToken(true);
  }
  await httpsCallable(functions, 'requestAccountDeletion')({ confirm: true });
  const uid = encodeURIComponent(user.uid);
  const clearPrivateCache = async () => {
    const pending = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(`pending-activity:v1:${uid}:`));
    await AsyncStorage.multiRemove([
      ...pending,
      `displayName:${auth.app.options.projectId}:${user.uid}`,
      `last-activity-summary:${uid}`,
      notificationBadgeKey(user.uid),
    ]);
  };
  await Promise.allSettled([
    clearPrivateCache(),
    setHealthAutoSyncEnabled(user.uid, false),
    setStepSyncEnabled(user.uid, false),
  ]);
  await signOut(auth);
}
