import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { joinGroupByCode } from './groups';
import { subscriptionErrors } from './subscriptionErrors';

function invitationsFor(uid) {
  return collection(db, 'users', uid, 'groupInvitations');
}

export async function sendGroupInvitation({ friendUid, group, senderId, senderName }) {
  await setDoc(doc(invitationsFor(friendUid), group.id), {
    groupName: group.name,
    code: group.inviteCode,
    senderId,
    senderName,
    createdAt: serverTimestamp(),
  });
}

export function subscribeToGroupInvitations(uid, onChange, onError) {
  return onSnapshot(
    query(invitationsFor(uid), orderBy('createdAt', 'desc')),
    (snap) => onChange(snap.docs.map((entry) => ({ ...entry.data(), id: entry.id }))),
    subscriptionErrors('invitations de groupe', onError)
  );
}

export function dismissGroupInvitation(uid, groupId) {
  return deleteDoc(doc(invitationsFor(uid), groupId));
}

export async function acceptGroupInvitation({ uid, userName, invitation }) {
  const groupId = await joinGroupByCode({ uid, userName, code: invitation.code, expectedGroupId: invitation.id });
  await dismissGroupInvitation(uid, groupId);
  return groupId;
}
