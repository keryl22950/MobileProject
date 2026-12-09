const { randomUUID } = require('node:crypto');
const { FieldValue } = require('firebase-admin/firestore');

const removedName = 'Compte supprimé';

function deletionAuthStatus(session, now = Date.now()) {
  if (!session?.uid) return 'unauthenticated';
  const provider = session.token?.firebase?.sign_in_provider;
  const signedInAt = session.token?.auth_time * 1000;
  if (provider === 'anonymous' || (Number.isFinite(signedInAt) && signedInAt <= now && now - signedInAt < 5 * 60_000)) {
    return null;
  }
  return 'failed-precondition';
}

async function queueAccountDeletion(db, uid) {
  const ref = db.collection('accountDeletionJobs').doc(uid);
  await db.runTransaction(async (transaction) => {
    if (!(await transaction.get(ref)).exists) {
      transaction.create(ref, {
        state: 'pending',
        actor: 'deleted_' + randomUUID(),
        requestedAt: FieldValue.serverTimestamp(),
      });
    }
  });
}

async function detachMemberships(db, uid) {
  for await (const group of db.collection('groups').where('memberIds', 'array-contains', uid).stream()) {
    await db.runTransaction(async (transaction) => {
      const current = (await transaction.get(group.ref)).data();
      if (!current?.memberIds?.includes(uid)) return;
      const remaining = current.memberIds.filter((id) => id !== uid);
      if (!remaining.length) {
        transaction.delete(group.ref);
        return;
      }

      const update = { memberIds: remaining };
      if (current.ownerId === uid) {
        const members = await transaction.get(group.ref.collection('members'));
        const ordered = members.docs
          .filter((member) => remaining.includes(member.id))
          .sort((a, b) => {
            const role = Number(b.data().role === 'admin') - Number(a.data().role === 'admin');
            const joined = (a.data().joinedAt?.toMillis?.() ?? 0) - (b.data().joinedAt?.toMillis?.() ?? 0);
            return role || joined || a.id.localeCompare(b.id);
          });
        update.ownerId = ordered[0]?.id ?? remaining[0];
        const next = group.ref.collection('members').doc(update.ownerId);
        transaction.set(
          next,
          { role: 'creator', ...(ordered[0] ? {} : { name: 'Membre', joinedAt: FieldValue.serverTimestamp() }) },
          { merge: true }
        );
      }
      transaction.update(group.ref, update);
      transaction.delete(group.ref.collection('members').doc(uid));
    });
  }
}

async function removeSharedReferences(db, uid, actor) {
  for await (const row of db.collectionGroup('friends').stream()) {
    if (row.id === uid && row.ref.path.startsWith('users/')) await row.ref.delete();
  }
  for (const kind of ['groupInvitations', 'friendRequests']) {
    for await (const row of db.collectionGroup(kind).select('senderId').stream()) {
      if (row.get('senderId') === uid && row.ref.path.startsWith('users/')) await row.ref.delete();
    }
  }
  for (const kind of ['progress', 'cumulative']) {
    for await (const row of db.collectionGroup(kind).select().stream()) {
      if (row.id === uid && row.ref.path.startsWith('groups/')) await row.ref.update({ name: removedName });
    }
  }
  for (const kind of ['messages', 'activities']) {
    for await (const row of db
      .collectionGroup(kind)
      .select('userId', 'userName', 'mentionIds', 'activityId')
      .stream()) {
      if (!row.ref.path.startsWith('groups/')) continue;
      const update = {};
      if (row.get('userId') === uid) {
        update.userId = actor;
        if (kind === 'messages' || typeof row.get('userName') === 'string') update.userName = removedName;
        if (kind === 'activities' && !row.get('activityId') && row.id.startsWith(uid + '_'))
          update.activityId = row.id.slice(uid.length + 1);
      }
      if (kind === 'messages' && Array.isArray(row.get('mentionIds')) && row.get('mentionIds').includes(uid)) {
        update.mentionIds = FieldValue.arrayRemove(uid);
      }
      if (Object.keys(update).length) await row.ref.update(update);
    }
  }
}

async function processAccountDeletion({ db, auth, bucket, uid }) {
  const job = db.collection('accountDeletionJobs').doc(uid);
  const data = (await job.get()).data();
  if (!data || data.state === 'complete') return;

  const ifAuthExists = async (operation) => {
    try {
      await operation();
    } catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
    }
  };
  await ifAuthExists(() => auth.updateUser(uid, { disabled: true }));
  await ifAuthExists(() => auth.revokeRefreshTokens(uid));
  for await (const device of db.collection('pushDevices').where('uid', '==', uid).stream()) {
    await device.ref.delete({ lastUpdateTime: device.updateTime }).catch((error) => {
      if (error.code !== 9 && error.code !== 5) throw error;
    });
  }
  await detachMemberships(db, uid);
  await removeSharedReferences(db, uid, data.actor);
  if (bucket) {
    await bucket.deleteFiles({ prefix: `avatars/${uid}/` }).catch((error) => {
      if (error.code !== 404) throw error;
    });
  }
  await db.recursiveDelete(db.collection('users').doc(uid));
  await ifAuthExists(() => auth.deleteUser(uid));
  await job.set({ state: 'complete', completedAt: FieldValue.serverTimestamp() });
}

module.exports = { deletionAuthStatus, queueAccountDeletion, processAccountDeletion };
