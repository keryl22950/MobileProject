import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

const storageKey = 'copeak-push-device';
const permissionOfferKey = 'copeak-push-permission-offered:v1';
const deviceRef = (token) => doc(db, 'pushDevices', token);
const isMobile = Platform.OS === 'android' || Platform.OS === 'ios';
let pending = Promise.resolve();
let pendingOffer = Promise.resolve();
let permissionOffered = false;

export function pushAllowed(permission) {
  return permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

async function prepareChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('copeak', {
      name: 'CoPeak',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

async function readRegistration() {
  const raw = await AsyncStorage.getItem(storageKey);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function unregisterPushDevice(uid) {
  const previous = await readRegistration();
  if (!previous || previous.uid !== uid) return;
  await deleteDoc(deviceRef(previous.token));
  await AsyncStorage.removeItem(storageKey);
}

export function syncPushDevice(uid, devicePushToken) {
  const sync = async () => {
    if (!isMobile || auth.currentUser?.uid !== uid) return;
    await prepareChannel();
    const permission = await Notifications.getPermissionsAsync();
    if (!pushAllowed(permission)) {
      await unregisterPushDevice(uid);
      return;
    }

    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) throw new Error('Le projet Expo n’est pas configuré.');
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
    if (auth.currentUser?.uid !== uid) return;
    const previous = await readRegistration();
    if (previous?.uid === uid && previous.token !== token) await unregisterPushDevice(uid).catch(() => {});
    await setDoc(deviceRef(token), { uid, updatedAt: serverTimestamp() });
    await AsyncStorage.setItem(storageKey, JSON.stringify({ uid, token }));
  };
  const result = pending.then(sync);
  pending = result.catch(() => {});
  return result;
}

export async function requestPushPermission(uid) {
  if (!isMobile || auth.currentUser?.uid !== uid) return null;
  await prepareChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (!pushAllowed(permission) && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (pushAllowed(permission)) await syncPushDevice(uid);
  return permission;
}

export function offerPushPermissionOnce(uid, canOffer, showOffer) {
  const check = async () => {
    const isCurrent = () => auth.currentUser?.uid === uid && canOffer();
    if (!isMobile || permissionOffered || !isCurrent()) return;
    if (await AsyncStorage.getItem(permissionOfferKey)) {
      permissionOffered = true;
      return;
    }

    const permission = await Notifications.getPermissionsAsync();
    if (pushAllowed(permission) || !permission.canAskAgain || !isCurrent()) return;
    permissionOffered = true;
    showOffer();
    await AsyncStorage.setItem(permissionOfferKey, 'true').catch(() => {});
  };
  const result = pendingOffer.then(check);
  pendingOffer = result.catch(() => {});
  return result;
}
