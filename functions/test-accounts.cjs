const assert = require('node:assert/strict');
const { test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { deletionAuthStatus, queueAccountDeletion, processAccountDeletion } = require('./account-deletion');

test('La confirmation d’un compte lié exige une authentification récente', () => {
  const now = 1_800_000_000_000;
  assert.equal(deletionAuthStatus(null, now), 'unauthenticated');
  const linked = (seconds) => ({
    uid: 'user',
    token: { firebase: { sign_in_provider: 'password' }, auth_time: now / 1000 - seconds },
  });
  assert.equal(deletionAuthStatus(linked(301), now), 'failed-precondition');
  assert.equal(deletionAuthStatus(linked(20), now), null);
  assert.equal(deletionAuthStatus({ uid: 'guest', token: { firebase: { sign_in_provider: 'anonymous' } } }, now), null);
});

test(
  'La suppression transfère le groupe, conserve les résultats et efface les données privées',
  { timeout: 30000 },
  async () => {
    assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? '', /^127[.]0[.]0[.]1:\d+$/);
    assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '', /^127[.]0[.]0[.]1:\d+$/);
    const app = initializeApp({ projectId: 'demo-challengeapp' }, 'account-deletion');
    try {
      const db = getFirestore(app);
      const auth = getAuth(app);
      const { uid } = await auth.createUser({ displayName: 'Compte à supprimer' });
      const { uid: admin } = await auth.createUser({ displayName: 'Admin' });
      const group = db.collection('groups').doc('deletion-test-group');
      const user = db.collection('users').doc(uid);
      const friend = db.collection('users').doc(admin).collection('friends').doc(uid);
      const message = group.collection('messages').doc('old');
      const score = group
        .collection('events')
        .doc('old')
        .collection('challenges')
        .doc('run')
        .collection('cumulative')
        .doc(uid);
      await Promise.all([
        group.set({ ownerId: uid, memberIds: [uid, admin] }),
        group.collection('members').doc(uid).set({ role: 'creator' }),
        group.collection('members').doc(admin).set({ role: 'admin' }),
        user.set({ displayName: 'Compte à supprimer' }),
        user.collection('activities').doc('private').set({ value: 5 }),
        friend.set({}),
        message.set({ userId: uid, userName: 'Compte à supprimer', text: 'Salut' }),
        score.set({ name: 'Compte à supprimer', value: 5 }),
      ]);

      await queueAccountDeletion(db, uid);
      await processAccountDeletion({ db, auth, uid });
      await processAccountDeletion({ db, auth, uid });
      await assert.rejects(auth.getUser(uid), { code: 'auth/user-not-found' });
      assert.equal((await user.get()).exists, false);
      assert.equal((await user.collection('activities').doc('private').get()).exists, false);
      assert.equal((await friend.get()).exists, false);
      assert.deepEqual((await group.get()).data(), { ownerId: admin, memberIds: [admin] });
      assert.equal((await group.collection('members').doc(admin).get()).get('role'), 'creator');
      assert.equal((await message.get()).get('userName'), 'Compte supprimé');
      assert.deepEqual((await score.get()).data(), { name: 'Compte supprimé', value: 5 });
    } finally {
      await deleteApp(app);
    }
  }
);
