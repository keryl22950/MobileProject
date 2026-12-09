const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { getStorage } = require('firebase-admin/storage');
const { onDocumentCreated, onDocumentDeleted } = require('firebase-functions/v2/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { cleanDeletedDocument } = require('./cleanup');
const { deletionAuthStatus, queueAccountDeletion, processAccountDeletion } = require('./account-deletion');
const {
  queueMentions,
  queueFriendRequest,
  queueGroupInvitation,
  queueEventReminders,
  deliverNotification,
  checkPushReceipts,
} = require('./notifications');

initializeApp();

function cleanupOnDelete(document) {
  return onDocumentDeleted({ document, retry: true }, ({ data, params }) =>
    cleanDeletedDocument(getFirestore(), data, { ...params, eventId: params.eventId ?? params.groupementId })
  );
}

exports.cleanDeletedGroup = cleanupOnDelete('groups/{groupId}');
exports.cleanDeletedEvent = cleanupOnDelete('groups/{groupId}/groupements/{groupementId}');
exports.cleanDeletedChallenge = cleanupOnDelete('groups/{groupId}/groupements/{groupementId}/challenges/{challengeId}');
exports.cleanDeletedCurrentEvent = cleanupOnDelete('groups/{groupId}/events/{eventId}');
exports.cleanDeletedCurrentChallenge = cleanupOnDelete('groups/{groupId}/events/{eventId}/challenges/{challengeId}');

exports.requestAccountDeletion = onCall(async (request) => {
  const status = deletionAuthStatus(request.auth);
  if (status) throw new HttpsError(status, 'Reconnecte-toi pour confirmer la suppression.');
  if (request.data?.confirm !== true) throw new HttpsError('invalid-argument', 'Confirme la suppression.');
  await queueAccountDeletion(getFirestore(), request.auth.uid);
  return { accepted: true };
});

exports.deleteAccountData = onDocumentCreated(
  { document: 'accountDeletionJobs/{uid}', retry: true, timeoutSeconds: 540 },
  async ({ params }) => {
    const project = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
    const bucketName =
      process.env.AVATAR_STORAGE_BUCKET ||
      (project ? project + (project.startsWith('demo-') ? '.appspot.com' : '.firebasestorage.app') : null);
    await processAccountDeletion({
      db: getFirestore(),
      auth: getAuth(),
      bucket: bucketName ? getStorage().bucket(bucketName) : null,
      uid: params.uid,
    });
  }
);

exports.notifyGroupMention = onDocumentCreated(
  { document: 'groups/{groupId}/messages/{messageId}', retry: true },
  ({ params, data }) => queueMentions(getFirestore(), params, data?.data())
);
exports.notifyFriendRequest = onDocumentCreated(
  { document: 'users/{uid}/friendRequests/{senderId}', retry: true },
  ({ params, data }) => queueFriendRequest(getFirestore(), params, data?.data())
);
exports.notifyGroupInvitation = onDocumentCreated(
  { document: 'users/{uid}/groupInvitations/{groupId}', retry: true },
  ({ params, data }) => queueGroupInvitation(getFirestore(), params, data?.data())
);
exports.sendNotification = onDocumentCreated(
  { document: 'users/{uid}/notifications/{noticeId}', retry: true },
  ({ params, data }) => {
    if (process.env.FUNCTIONS_EMULATOR !== 'true') return deliverNotification(getFirestore(), data, params.uid);
  }
);
exports.scheduleEventReminders = onSchedule('every 5 minutes', () => queueEventReminders(getFirestore()));
exports.pollPushReceipts = onSchedule('every 15 minutes', () => {
  if (process.env.FUNCTIONS_EMULATOR !== 'true') return checkPushReceipts(getFirestore());
});
