import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import * as firestoreSdk from 'firebase/firestore';
import * as storageSdk from 'firebase/storage';
import { getStorage, connectStorageEmulator, ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';
import * as base64 from 'base64-js';
import { loadService } from './load-service.mjs';
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  query,
  writeBatch,
} from 'firebase/firestore';

const projectId = 'demo-challengeapp';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
assert(authHost && firestoreHost, 'Run with the Auth and Firestore emulators');
const firestore = new URL('http://' + firestoreHost);
const apps = [];

async function client(name) {
  const app = initializeApp({ projectId, apiKey: 'demo-key', storageBucket: projectId + '.appspot.com' }, name);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const { user } = await signInAnonymously(auth);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, firestore.hostname, Number(firestore.port));
  const storage = getStorage(app);
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    const storageEmulator = new URL('http://' + process.env.FIREBASE_STORAGE_EMULATOR_HOST);
    connectStorageEmulator(storage, storageEmulator.hostname, Number(storageEmulator.port));
  }
  return { db, storage, uid: user.uid };
}

const denied = (promise) => assert.rejects(promise, { code: 'permission-denied' });
const group = ({ db }) => doc(db, 'groups', 'test-group');
const member = (client, uid = client.uid) => doc(group(client), 'members', uid);
const profile = (role) => ({ name: 'Test', role, joinedAt: serverTimestamp() });

try {
  const [owner, participant, outsider] = await Promise.all(['owner', 'participant', 'outsider'].map(client));
  const create = writeBatch(owner.db);
  const release = doc(owner.db, 'appReleases', 'preview_android');
  await getDoc(release);
  await denied(setDoc(release, { version: '2.0.0', installUrl: 'https://example.com' }));
  await denied(getDocs(collection(owner.db, 'appReleases')));
  create.set(group(owner), { name: 'Test', inviteCode: 'ABCDEF', ownerId: owner.uid, memberIds: [owner.uid] });
  create.set(member(owner), profile('creator'));
  await create.commit();

  const invitations = query(collection(outsider.db, 'groups'), where('inviteCode', '==', 'ABCDEF'));
  assert.equal((await getDocs(invitations)).size, 1);
  await denied(setDoc(member(outsider), profile('participant')));
  await denied(getDocs(collection(group(outsider), 'members')));
  const score = (client, uid = client.uid) =>
    doc(group(client), 'events', 'event', 'challenges', 'challenge', 'cumulative', uid);
  await denied(setDoc(score(outsider), { value: 1 }));

  const join = writeBatch(participant.db);
  join.update(group(participant), { memberIds: arrayUnion(participant.uid) });
  join.set(member(participant), profile('participant'));
  await join.commit();
  const preferences = (client, uid = client.uid) => doc(client.db, 'users', uid, 'settings', 'notifications');
  await setDoc(preferences(owner), { mentions: false });
  await denied(getDoc(preferences(participant, owner.uid)));
  await denied(setDoc(preferences(participant, owner.uid), { results: false }));
  await denied(setDoc(preferences(owner), { mentions: 'false' }));
  const pushDevice = (client) => doc(client.db, 'pushDevices', 'ExponentPushToken[test_0123]');
  await setDoc(pushDevice(owner), { uid: owner.uid, updatedAt: serverTimestamp() });
  await denied(getDoc(pushDevice(outsider)));
  await denied(deleteDoc(pushDevice(outsider)));
  await denied(setDoc(pushDevice(outsider), { uid: owner.uid, updatedAt: serverTimestamp() }));
  await deleteDoc(pushDevice(owner));

  await setDoc(doc(owner.db, 'users', owner.uid), { displayName: 'Hôte' });
  await setDoc(doc(participant.db, 'users', participant.uid), { displayName: 'Ami' });
  const friendRequests = (db) =>
    loadService('friendRequests.js', {
      'firebase/firestore': firestoreSdk,
      './firebase': { db },
    });
  const senderApi = await friendRequests(owner.db);
  const recipientApi = await friendRequests(participant.db);
  await denied(setDoc(doc(owner.db, 'users', participant.uid, 'friends', owner.uid), { addedAt: serverTimestamp() }));
  const request = { uid: owner.uid, friendUid: participant.uid, displayName: 'Hôte' };
  assert.equal(await senderApi.sendFriendRequest(request), true);
  assert.equal(await senderApi.sendFriendRequest(request), false);
  assert.equal(await recipientApi.acceptFriendRequest(participant.uid, owner.uid), true);
  assert.equal(await recipientApi.acceptFriendRequest(participant.uid, owner.uid), false);
  assert.ok((await getDoc(doc(owner.db, 'users', owner.uid, 'friends', participant.uid))).exists());
  assert.ok((await getDoc(doc(participant.db, 'users', participant.uid, 'friends', owner.uid))).exists());
  const message = (client, id) => doc(group(client), 'messages', id);
  const body = { userId: owner.uid, text: '@Alice', createdAt: serverTimestamp() };
  await setDoc(message(owner, 'mention-valid'), { ...body, mentionIds: [participant.uid] });
  await setDoc(message(owner, 'mention-old-client'), body);
  await denied(setDoc(message(owner, 'mention-outsider'), { ...body, mentionIds: [outsider.uid] }));
  await denied(setDoc(message(owner, 'mention-self'), { ...body, mentionIds: [owner.uid] }));
  await denied(
    setDoc(message(owner, 'mention-duplicate'), { ...body, mentionIds: [participant.uid, participant.uid] })
  );
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    const objectPath = `avatars/${owner.uid}/avatar01234567.jpg`;
    const ownAvatar = ref(owner.storage, objectPath);
    const guestView = ref(participant.storage, objectPath);
    const bytes = new Uint8Array([255, 216, 255, 217]);
    await assert.rejects(uploadBytes(guestView, bytes, { contentType: 'image/jpeg' }), {
      code: 'storage/unauthorized',
    });
    await assert.rejects(uploadBytes(ownAvatar, bytes, { contentType: 'text/plain' }), {
      code: 'storage/unauthorized',
    });
    await uploadBytes(ownAvatar, bytes, { contentType: 'image/jpeg' });
    assert.deepEqual(new Uint8Array(await getBytes(guestView)), bytes);
    await assert.rejects(deleteObject(guestView), { code: 'storage/unauthorized' });
    await deleteObject(ownAvatar);

    const BrowserBlob = globalThis.Blob;
    class ReactNativeBlob extends BrowserBlob {
      constructor(parts, options) {
        if (parts.some((part) => part instanceof ArrayBuffer || ArrayBuffer.isView(part))) {
          throw new Error("Creating blobs from 'ArrayBuffer' and 'ArrayBufferView' are not supported");
        }
        super(parts, options);
      }
    }

    const photoUri = 'file:///cache/avatar.jpg';
    class PhotoRequest {
      open(method, uri) {
        assert.equal(method, 'GET');
        assert.equal(uri, photoUri);
      }

      send() {
        assert.equal(this.responseType, 'blob');
        this.status = 0;
        this.response = new ReactNativeBlob([new BrowserBlob([bytes])], { type: 'image/jpeg' });
        queueMicrotask(() => this.onload());
      }
    }

    const avatarApi = ({ db, storage }) =>
      loadService(
        'avatars.js',
        {
          'firebase/firestore': firestoreSdk,
          'firebase/storage': storageSdk,
          'base64-js': base64,
          './firebase': { db, storage },
          './test-environment': { XMLHttpRequest: PhotoRequest },
        },
        (source) => "import { XMLHttpRequest } from './test-environment';\n" + source
      );
    const ownerAvatars = await avatarApi(owner);
    const participantAvatars = await avatarApi(participant);
    const ownerProfile = doc(owner.db, 'users', owner.uid);
    globalThis.Blob = ReactNativeBlob;
    try {
      await ownerAvatars.setProfileAvatar(owner.uid, photoUri);
      const firstKey = (await getDoc(ownerProfile)).get('avatarKey');
      assert.equal(await participantAvatars.readAvatar(owner.uid, firstKey), 'data:image/jpeg;base64,/9j/2Q==');

      await ownerAvatars.setProfileAvatar(owner.uid, photoUri);
      const secondKey = (await getDoc(ownerProfile)).get('avatarKey');
      assert.notEqual(secondKey, firstKey);
      await assert.rejects(getBytes(ref(owner.storage, `avatars/${owner.uid}/${firstKey}.jpg`)), {
        code: 'storage/object-not-found',
      });

      await ownerAvatars.setProfileAvatar(owner.uid, null);
      assert.equal((await getDoc(ownerProfile)).get('avatarKey'), null);
      await assert.rejects(getBytes(ref(owner.storage, `avatars/${owner.uid}/${secondKey}.jpg`)), {
        code: 'storage/object-not-found',
      });
    } finally {
      globalThis.Blob = BrowserBlob;
    }
  }
  await setDoc(score(participant), { value: 1 });
  await denied(setDoc(score(participant, owner.uid), { value: 1 }));
  await denied(updateDoc(group(participant), { name: 'Rename' }));
  await denied(updateDoc(group(participant), { memberIds: arrayUnion(outsider.uid) }));
  await denied(updateDoc(member(participant), { role: 'admin' }));
  await updateDoc(member(owner, participant.uid), { role: 'admin' });
  await updateDoc(group(participant), { name: 'Rename' });
  await denied(updateDoc(member(participant, owner.uid), { role: 'participant' }));

  const leave = writeBatch(owner.db);
  leave.update(member(owner, participant.uid), { role: 'creator' });
  leave.update(group(owner), { memberIds: arrayRemove(owner.uid), ownerId: participant.uid });
  leave.delete(member(owner));
  await leave.commit();
  await denied(setDoc(score(owner), { value: 2 }));

  const close = writeBatch(participant.db);
  close.delete(member(participant));
  close.delete(group(participant));
  await close.commit();

  // Les APK existants utilisent encore des écritures séparées.
  await setDoc(group(owner), { name: 'Legacy', inviteCode: 'ABCDEF', ownerId: owner.uid, memberIds: [owner.uid] });
  await setDoc(member(owner), profile('creator'));
  await updateDoc(group(outsider), { memberIds: arrayUnion(outsider.uid) });
  await setDoc(member(outsider), profile('participant'));
  await updateDoc(group(outsider), { memberIds: arrayRemove(outsider.uid) });
  await deleteDoc(member(outsider));
  await updateDoc(group(participant), { memberIds: arrayUnion(participant.uid) });
  await setDoc(member(participant), profile('participant'));
  await updateDoc(member(owner, participant.uid), { role: 'creator' });
  await updateDoc(group(owner), { memberIds: arrayRemove(owner.uid), ownerId: participant.uid });
  await deleteDoc(member(owner));

  const groupService = (db) => loadService('groups.js', { 'firebase/firestore': firestoreSdk, './firebase': { db } });
  const [ownerGroups, outsiderGroups] = await Promise.all([owner, outsider].map(({ db }) => groupService(db)));
  const newGroupId = await ownerGroups.createGroup({ uid: owner.uid, userName: 'Test', name: 'Indexé' });
  const newGroup = (await getDoc(doc(owner.db, 'groups', newGroupId))).data();
  assert.equal(newGroup.inviteCode.length, 10);
  const eventDependencies = { 'firebase/firestore': firestoreSdk, './firebase': { db: owner.db } };
  const ownerEvents = await loadService('events.js', eventDependencies);
  const { readGroupEvents, legacyEventId } = await loadService('eventStorage.js', eventDependencies);
  const eventId = await ownerEvents.createEvent({
    groupId: newGroupId,
    createdBy: owner.uid,
    name: 'Course',
    recurring: false,
    durationHours: 24,
  });
  const current = doc(owner.db, 'groups', newGroupId, 'events', eventId);
  const legacy = doc(owner.db, 'groups', newGroupId, 'groupements', eventId);
  assert.equal((await getDoc(current)).data().name, 'Course');
  await setDoc(legacy, { name: 'Historique', durationHours: 1, recurring: false });
  await ownerEvents.startEvent({ groupId: newGroupId, eventId: legacyEventId(eventId) });
  assert.equal((await getDoc(current)).data().status, 'pending');
  assert.equal((await getDoc(legacy)).data().status, 'active');
  assert.deepEqual(
    (await readGroupEvents(newGroupId)).map((event) => event.id).sort(),
    [eventId, legacyEventId(eventId)].sort()
  );
  for (const event of [current, legacy]) await denied(getDoc(doc(outsider.db, event.path)));
  await denied(setDoc(doc(owner.db, 'groups', newGroupId, 'unrelated', 'event', 'challenges', 'challenge'), {}));

  const stepsChallenge = doc(legacy, 'challenges', 'steps');
  const steps = { presetId: 'steps', label: 'Pas', unit: 'pas', icon: '👣' };
  await setDoc(stepsChallenge, { ...steps, createdAt: serverTimestamp() });
  const date = new Date();
  const { findAutomaticChallenges } = await loadService('quickLog.js', eventDependencies);
  const targets = await findAutomaticChallenges({ uid: owner.uid, ...steps, date });
  assert.deepEqual(
    targets.map((target) => [target.eventId, target.challengeId]),
    [[legacyEventId(eventId), 'steps']]
  );
  const { saveActivity } = await loadService('activities.js', eventDependencies);
  assert.equal(
    await saveActivity({
      uid: owner.uid,
      userName: 'Hôte',
      activityId: 'auto-steps',
      ...steps,
      date,
      value: 1234,
      targets,
      autoAssign: true,
    }),
    true
  );
  const progress = doc(stepsChallenge, 'periods', 'P0', 'progress', owner.uid);
  assert.equal((await getDoc(progress)).data().value, 1234);

  const invite = (db) => doc(db, 'groupInvites', newGroup.inviteCode);
  assert.equal((await getDoc(invite(outsider.db))).data().groupId, newGroupId);
  await denied(getDocs(collection(outsider.db, 'groupInvites')));
  await denied(setDoc(invite(outsider.db), { groupId: 'other' }));
  const joinByCode = () =>
    outsiderGroups.joinGroupByCode({ uid: outsider.uid, userName: 'Test', code: newGroup.inviteCode.toLowerCase() });
  assert.equal(await joinByCode(), newGroupId);
  assert.equal(await joinByCode(), newGroupId);
  assert.match(firestoreHost, /^127\.0\.0\.1:\d+$/);
  const alertUrl = `${firestore.origin}/v1/projects/${projectId}/databases/(default)/documents/users/${owner.uid}/notifications`;
  for (const [id, timestampValue] of [
    ['older-alert', '2026-12-09T12:00:00Z'],
    ['newer-alert', '2026-12-10T12:00:00Z'],
  ]) {
    const response = await fetch(`${alertUrl}/${id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { title: { stringValue: id }, createdAt: { timestampValue } } }),
    });
    assert.ok(response.ok, await response.text());
  }
  const { subscribeToNewAlerts } = await loadService('notificationInbox.js', {
    'firebase/firestore': firestoreSdk,
    './firebase': { db: owner.db },
  });
  let stopAlerts;
  try {
    const alerts = await new Promise((resolve, reject) => {
      stopAlerts = subscribeToNewAlerts(owner.uid, Date.parse('2026-12-10T00:00:00Z'), resolve, reject);
    });
    assert.deepEqual(alerts.map(({ title }) => title), ['newer-alert']);
  } finally {
    stopAlerts?.();
  }

  const settingsUrl = `${firestore.origin}/v1/projects/${projectId}/databases/(default)/documents/appConfig/groupPrivacy`;
  const switchPrivacy = async (enabled) => {
    const response = await fetch(settingsUrl, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { enabled: { booleanValue: enabled } } }),
    });
    assert.ok(response.ok, await response.text());
  };
  const fresh = await client('private-outsider');
  const freshGroups = await groupService(fresh.db);
  const loadInvitations = (db, groups) =>
    loadService('groupInvitations.js', {
      'firebase/firestore': firestoreSdk,
      './firebase': { db },
      './groups': groups,
    });
  const ownerInvitations = await loadInvitations(owner.db, ownerGroups);
  const freshInvitations = await loadInvitations(fresh.db, freshGroups);
  const inviteFriend = (overrides = {}) =>
    ownerInvitations.sendGroupInvitation({
      friendUid: fresh.uid,
      senderId: owner.uid,
      senderName: 'Hôte',
      group: { ...newGroup, id: newGroupId },
      ...overrides,
    });
  const receivedInvite = (db) => doc(db, 'users', fresh.uid, 'groupInvitations', newGroupId);
  await setDoc(doc(owner.db, 'users', owner.uid), { displayName: 'Hôte' });
  await denied(inviteFriend());
  await setDoc(doc(owner.db, 'users', owner.uid, 'friends', fresh.uid), { addedAt: serverTimestamp() });
  await denied(inviteFriend({ senderName: 'Usurpé' }));
  await denied(inviteFriend({ group: { ...newGroup, id: newGroupId, inviteCode: 'ABCDEF' } }));
  await inviteFriend();
  await inviteFriend();
  await denied(getDoc(receivedInvite(outsider.db)));
  await denied(deleteDoc(receivedInvite(owner.db)));
  const directInvite = (await getDoc(receivedInvite(fresh.db))).data();
  assert.equal(directInvite.senderName, 'Hôte');
  await freshInvitations.dismissGroupInvitation(fresh.uid, newGroupId);
  assert.equal((await getDoc(receivedInvite(fresh.db))).exists(), false);
  await inviteFriend();

  const privateGroup = doc(fresh.db, 'groups', newGroupId);
  const freshMember = doc(privateGroup, 'members', fresh.uid);
  await denied(setDoc(doc(fresh.db, 'appConfig', 'groupPrivacy'), { enabled: true }));
  await switchPrivacy(true);
  try {
    await denied(getDoc(privateGroup));
    await denied(getDocs(query(collection(fresh.db, 'groups'), where('inviteCode', '==', newGroup.inviteCode))));
    await denied(updateDoc(privateGroup, { memberIds: arrayUnion(fresh.uid) }));
    await denied(setDoc(freshMember, profile('participant')));
    const wrongCode = writeBatch(fresh.db);
    wrongCode.update(privateGroup, { memberIds: arrayUnion(fresh.uid) });
    wrongCode.set(freshMember, { ...profile('participant'), inviteCode: 'ABCDEF' });
    await denied(wrongCode.commit());
    await denied(
      setDoc(doc(fresh.db, 'groups', 'old-client-create'), {
        ownerId: fresh.uid,
        memberIds: [fresh.uid],
        inviteCode: 'ABCDEG',
      })
    );
    assert.equal(
      await freshInvitations.acceptGroupInvitation({
        uid: fresh.uid,
        userName: 'Test',
        invitation: { ...directInvite, id: newGroupId },
      }),
      newGroupId
    );
    assert.equal((await getDoc(receivedInvite(fresh.db))).exists(), false);
    assert.ok((await getDoc(privateGroup)).exists());
    const myGroups = query(collection(fresh.db, 'groups'), where('memberIds', 'array-contains', fresh.uid));
    assert.deepEqual(
      (await getDocs(myGroups)).docs.map((entry) => entry.id),
      [newGroupId]
    );
    const createdInPrivate = await freshGroups.createGroup({ uid: fresh.uid, userName: 'Test', name: 'Privé' });
    assert.ok((await getDoc(doc(fresh.db, 'groups', createdInPrivate))).exists());
  } finally {
    await switchPrivacy(false);
  }
  assert.equal(
    (await getDocs(query(collection(fresh.db, 'groups'), where('inviteCode', '==', newGroup.inviteCode)))).size,
    1
  );
  console.log('Firestore rules checks passed');
} finally {
  await Promise.all(apps.map(deleteApp));
}
