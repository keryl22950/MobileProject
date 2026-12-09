const { createHash } = require('node:crypto');
const { FieldValue } = require('firebase-admin/firestore');

const hour = 3600000;
const day = 24 * hour;
const catchup = 15 * 60_000;

function eventReminders(event, now, lookback = catchup) {
  const rawStart = event.startedAt;
  const start = rawStart?.toMillis?.() ?? (rawStart == null ? NaN : +new Date(rawStart));
  const length = (event.recurring ? event.recurrenceHours : event.durationHours) * hour;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(length) ||
    length <= 0 ||
    !Number.isFinite(start + length) ||
    now < start
  )
    return [];
  const current = event.recurring ? Math.floor((now - start) / length) : 0;
  const slots = [];
  for (let index = Math.max(0, current - 1); index <= current; index++) {
    const from = start + length * index;
    const end = from + length;
    const periodKey = `P${index}`;
    const due = (at) => at <= now && at > now - lookback;
    if (due(end)) slots.push({ stage: 'end', periodKey });
    if (now < end && due(end - Math.min(day, length * 0.15))) slots.push({ stage: 'near', periodKey });
    else if (now < end && due(from + length / 2)) slots.push({ stage: 'half', periodKey });
  }
  return slots;
}

function noticeId(identity) {
  return createHash('sha256').update(JSON.stringify(identity)).digest('hex');
}

async function queueNotice(db, uid, identity, category, title, body, data) {
  const id = noticeId(identity);
  const ref = db.collection('users').doc(uid).collection('notifications').doc(id);
  try {
    await ref.create({
      category,
      title,
      body,
      createdAt: FieldValue.serverTimestamp(),
      data: { ...data, recipientUid: uid, alertId: id },
    });
  } catch (error) {
    if (error.code !== 6) throw error;
  }
}

async function forRecipients(recipients, action) {
  for (let offset = 0; offset < recipients.length; offset += 20) {
    await Promise.all(recipients.slice(offset, offset + 20).map(action));
  }
}

async function queueMentions(db, { groupId, messageId }, message) {
  if (!Array.isArray(message?.mentionIds) || !message.mentionIds.length) return;
  const group = (await db.collection('groups').doc(groupId).get()).data();
  if (!group?.memberIds?.includes(message.userId)) return;
  const recipients = [...new Set(message.mentionIds)]
    .filter((uid) => uid !== message.userId && group.memberIds.includes(uid))
    .slice(0, 5);
  await forRecipients(recipients, (uid) =>
    queueNotice(
      db,
      uid,
      ['mention', groupId, messageId],
      'mentions',
      `Mention · ${group.name}`,
      'Un membre t’a mentionné dans la discussion.',
      { kind: 'mention', groupId }
    )
  );
}

function queueFriendRequest(db, { uid, senderId }, request) {
  if (!request || request.senderId !== senderId || uid === senderId) return;
  const created = request.createdAt?.toMillis?.() ?? Date.now();
  return queueNotice(
    db,
    uid,
    ['friend-request', senderId, Math.floor(created / day)],
    'friends',
    'Demande d’amitié',
    'Ouvre tes notifications pour répondre à la demande.',
    { kind: 'friend-request' }
  );
}

function queueGroupInvitation(db, { uid, groupId }, invitation) {
  if (!invitation) return;
  const created = invitation.createdAt?.toMillis?.() ?? Date.now();
  return queueNotice(
    db,
    uid,
    ['group-invitation', groupId, Math.floor(created / day)],
    'invitations',
    'Invitation de groupe',
    `Tu as été invité dans « ${invitation.groupName} ».`,
    { kind: 'group-invitation' }
  );
}

async function queueEventReminders(db, now = Date.now()) {
  for (const source of ['events', 'groupements']) {
    for await (const event of db
      .collectionGroup(source)
      .select('name', 'startedAt', 'recurring', 'recurrenceHours', 'durationHours')
      .stream()) {
      const path = event.ref.path.split('/');
      if (path.length !== 4 || path[0] !== 'groups') continue;
      const reminders = eventReminders(event.data(), now);
      if (!reminders.length) continue;
      const group = (await event.ref.parent.parent.get()).data();
      if (!group?.memberIds?.length) continue;
      const groupId = path[1];
      const eventId = source === 'groupements' ? 'legacy:' + event.id : event.id;
      const title = event.get('name') ?? 'Événement CoPeak';
      for (const { stage, periodKey } of reminders) {
        const ended = stage === 'end';
        const body = ended
          ? 'La période est terminée. Consulte les résultats.'
          : stage === 'half'
            ? 'La moitié du temps est écoulée.'
            : 'La fin de la période approche.';
        await forRecipients(group.memberIds, (uid) =>
          queueNotice(db, uid, [groupId, eventId, periodKey, stage], ended ? 'results' : 'deadlines', title, body, {
            kind: ended ? 'result' : 'deadline',
            groupId,
            eventId,
            periodKey,
          })
        );
      }
    }
  }
}

async function loadExpo(endpoint, payload, fetcher) {
  const response = await fetcher(`https://exp.host/--/api/v2/push/${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.EXPO_PUSH_ACCESS_TOKEN ? { Authorization: 'Bearer ' + process.env.EXPO_PUSH_ACCESS_TOKEN } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Expo Push Service HTTP ${response.status}`);
  return (await response.json()).data;
}

async function removeDevice(ref, lastUpdateTime) {
  await ref.delete({ lastUpdateTime }).catch((error) => {
    if (error.code !== 9 && error.code !== 5) throw error;
  });
}

async function deliverNotification(db, snapshot, uid, fetcher = fetch) {
  if (!snapshot) return;
  const notice = snapshot.data();
  const user = db.collection('users').doc(uid);
  const prefs = (await user.collection('settings').doc('notifications').get()).data();
  if (prefs?.[notice.category] === false || (await db.collection('accountDeletionJobs').doc(uid).get()).exists) return;
  if (notice.data.groupId) {
    const group = (await db.collection('groups').doc(notice.data.groupId).get()).data();
    if (!group?.memberIds?.includes(uid)) return;
  }
  const devices = (await db.collection('pushDevices').where('uid', '==', uid).get()).docs.filter(
    (device) => Date.now() - (device.get('updatedAt')?.toMillis?.() ?? 0) <= 30 * day
  );
  if (!devices.length) return;
  const claimed = await db.runTransaction(async (transaction) => {
    const current = await transaction.get(snapshot.ref);
    if (!current.exists || current.get('deliveryAttemptedAt')) return false;
    transaction.update(current.ref, { deliveryAttemptedAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!claimed) return;

  for (let offset = 0; offset < devices.length; offset += 100) {
    const batch = devices.slice(offset, offset + 100);
    // Expo n’offre pas de clé d’idempotence. Une tentative dont la réponse a été perdue ne doit pas être rejouée.
    const tickets = await loadExpo(
      'send',
      batch.map((device) => ({
        to: device.id,
        title: notice.title,
        body: notice.body,
        channelId: 'copeak',
        data: notice.data,
      })),
      fetcher
    );
    for (const [index, ticket] of (tickets ?? []).entries()) {
      const device = batch[index];
      if (!device) continue;
      if (ticket.details?.error === 'DeviceNotRegistered') await removeDevice(device.ref, device.updateTime);
      else if (ticket.id && ticket.status === 'ok') {
        await db
          .collection('pushReceipts')
          .doc(ticket.id)
          .set({
            token: device.id,
            deviceUpdateTime: device.updateTime,
            checkAfter: new Date(Date.now() + catchup),
            expiresAt: new Date(Date.now() + day),
          });
      }
    }
  }
}

async function checkPushReceipts(db, now = Date.now(), fetcher = fetch) {
  const due = await db.collection('pushReceipts').where('checkAfter', '<=', new Date(now)).limit(100).get();
  if (due.empty) return;
  const receipts = await loadExpo('getReceipts', { ids: due.docs.map(({ id }) => id) }, fetcher);
  for (const row of due.docs) {
    const receipt = receipts?.[row.id];
    if (receipt?.details?.error === 'DeviceNotRegistered') {
      await removeDevice(db.collection('pushDevices').doc(row.get('token')), row.get('deviceUpdateTime'));
    }
    if (receipt || +row.get('expiresAt').toDate() <= now) await row.ref.delete();
    else await row.ref.update({ checkAfter: new Date(now + catchup) });
  }
}

module.exports = {
  eventReminders,
  queueMentions,
  queueFriendRequest,
  queueGroupInvitation,
  queueEventReminders,
  deliverNotification,
  checkPushReceipts,
};
