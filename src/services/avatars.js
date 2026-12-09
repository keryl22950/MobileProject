import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadString } from 'firebase/storage';
import { fromByteArray } from 'base64-js';
import { db, storage } from './firebase';

const maxBytes = 262144;
const cache = new Map();
const validKey = (key) => typeof key === 'string' && /^[a-z0-9]{12,50}$/.test(key);
const avatarRef = (uid, key) => ref(storage, `avatars/${uid}/${key}.jpg`);

async function removeObject(uid, key) {
  if (!validKey(key)) return;
  await deleteObject(avatarRef(uid, key)).catch((error) => {
    if (error.code !== 'storage/object-not-found') throw error;
  });
}

export async function setProfileAvatar(uid, jpegBase64) {
  const profile = doc(db, 'users', uid);
  const key = jpegBase64 ? Date.now().toString(36) + Math.random().toString(36).slice(2).padEnd(10, '0') : null;
  if (key) {
    if (jpegBase64.length * 0.75 > maxBytes) throw new Error('Choisis une photo moins volumineuse.');
    await uploadString(avatarRef(uid, key), jpegBase64, 'base64', { contentType: 'image/jpeg' });
  }

  let previous;
  try {
    previous = await runTransaction(db, async (transaction) => {
      const current = await transaction.get(profile);
      transaction.update(profile, { avatarKey: key });
      return current.data()?.avatarKey;
    });
  } catch (error) {
    if (key) {
      // Check the server before deleting an upload whose transaction response may have been lost.
      await getDocFromServer(profile)
        .then((snapshot) => {
          if (snapshot.data()?.avatarKey !== key) return removeObject(uid, key);
        })
        .catch(() => {});
    }
    throw error;
  }
  await removeObject(uid, previous).catch(() => {});
}

export function readAvatar(uid, key) {
  if (!validKey(key)) return Promise.resolve(null);
  const id = `${uid}/${key}`;
  if (!cache.has(id)) {
    if (cache.size >= 80) cache.delete(cache.keys().next().value);
    const pending = getBytes(avatarRef(uid, key), maxBytes)
      .then((bytes) => 'data:image/jpeg;base64,' + fromByteArray(new Uint8Array(bytes)))
      .catch(() => {
        cache.delete(id);
        return null;
      });
    cache.set(id, pending);
  }
  return cache.get(id);
}
