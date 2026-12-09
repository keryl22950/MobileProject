const assert = require('node:assert/strict');
const { test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const {
  eventReminders,
  queueMentions,
  queueEventReminders,
  deliverNotification,
  checkPushReceipts,
} = require('./notifications');

const hour = 3600000;
const start = Date.UTC(2026, 8, 1);

test('Les rappels suivent la durée réelle et la clôture de la bonne période', () => {
  const event = { startedAt: new Date(start), durationHours: 10 };
  assert.deepEqual(eventReminders(event, start + 5 * hour - 1), []);
  assert.deepEqual(eventReminders(event, start + 5 * hour), [{ stage: 'half', periodKey: 'P0' }]);
  assert.deepEqual(eventReminders(event, start + 8.5 * hour), [{ stage: 'near', periodKey: 'P0' }]);
  assert.deepEqual(eventReminders(event, start + 10 * hour), [{ stage: 'end', periodKey: 'P0' }]);
  assert.deepEqual(eventReminders(event, start + 11 * hour), []);
  const recurring = { ...event, recurring: true, recurrenceHours: 10 };
  assert.deepEqual(eventReminders(recurring, start + 30 * hour), [{ stage: 'end', periodKey: 'P2' }]);
  assert.deepEqual(eventReminders(recurring, start + 35 * hour), [{ stage: 'half', periodKey: 'P3' }]);
});

test('Une seule livraison est tentée et les préférences et reçus sont pris en compte', { timeout: 30000 }, async () => {
  assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? '', /^127[.]0[.]0[.]1:\d+$/);
  const app = initializeApp({ projectId: 'demo-challengeapp' }, 'test-notifications');
  try {
    const db = getFirestore(app);
    const groupId = 'notifications-group';
    const group = db.collection('groups').doc(groupId);
    const sender = 'notifications-sender';
    const receiver = 'notifications-receiver';
    const user = db.collection('users').doc(receiver);
    await group.set({ memberIds: [sender, receiver], name: 'Groupe de test' });
    const msg = { userId: sender, mentionIds: [receiver, receiver, 'outside', sender] };
    const params = { groupId, messageId: 'one' };
    await Promise.all([queueMentions(db, params, msg), queueMentions(db, params, msg)]);
    const inbox = user.collection('notifications');
    let delivery = await inbox.get();
    assert.equal(delivery.size, 1);
    assert.equal((await db.collection('users').doc('outside').collection('notifications').get()).size, 0);

    const token = 'ExpoPushToken[test_device]';
    const device = db.collection('pushDevices').doc(token);
    await device.set({ uid: receiver, updatedAt: FieldValue.serverTimestamp() });
    const prefs = user.collection('settings').doc('notifications');
    let sendCount = 0;
    const fakeFetch = async (url, options) => {
      if (url.endsWith('/getReceipts'))
        return {
          ok: true,
          json: async () => ({
            data: { 'ticket-one': { status: 'error', details: { error: 'DeviceNotRegistered' } } },
          }),
        };
      sendCount++;
      const [push] = JSON.parse(options.body);
      assert.equal(push.to, token);
      assert.equal(push.data.recipientUid, receiver);
      assert.equal(push.data.kind, 'mention');
      return { ok: true, json: async () => ({ data: [{ id: 'ticket-one', status: 'ok' }] }) };
    };
    await prefs.set({ mentions: false });
    await deliverNotification(db, delivery.docs[0], receiver, fakeFetch);
    assert.equal(sendCount, 0);
    await prefs.set({ mentions: true });
    await Promise.all([
      deliverNotification(db, delivery.docs[0], receiver, fakeFetch),
      deliverNotification(db, delivery.docs[0], receiver, fakeFetch),
    ]);
    assert.equal(sendCount, 1);
    await checkPushReceipts(db, Date.now() + 16 * 60000, fakeFetch);
    assert.equal((await device.get()).exists, false);

    await group
      .collection('groupements')
      .doc('historique')
      .set({ startedAt: new Date(start), durationHours: 10, name: 'Ancien défi' });
    await queueEventReminders(db, start + 10 * hour);
    await queueEventReminders(db, start + 10 * hour + 60000);
    delivery = await inbox.get();
    assert.equal(delivery.size, 2);
    const result = delivery.docs.find((entry) => entry.get('data.kind') === 'result');
    assert.equal(result.get('data.eventId'), 'legacy:historique');
    assert.equal(result.get('data.periodKey'), 'P0');
  } finally {
    await deleteApp(app);
  }
});
