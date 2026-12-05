import { collection, doc, getDocFromServer, getDocsFromServer, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { getActivityPeriod } from './events';
import { eventRef, readGroupEvents } from './eventStorage';

const timeOf = (value) => value?.toDate?.() ?? (value ? new Date(value) : null);

export async function findAutomaticChallenges({ uid, presetId, unit, date }) {
  const at = new Date(date);
  const groups = await getDocsFromServer(query(collection(db, 'groups'), where('memberIds', 'array-contains', uid)));
  const matches = [];
  for (const group of groups.docs) {
    const membership = await getDocFromServer(doc(db, 'groups', group.id, 'members', uid));
    if (timeOf(membership.data()?.joinedAt) > at) continue;

    for (const event of await readGroupEvents(group.id, getDocsFromServer)) {
      const period = getActivityPeriod(event, at);
      if (!period) continue;
      const challenges = await getDocsFromServer(
        query(collection(eventRef(group.id, event.id), 'challenges'), where('presetId', '==', presetId))
      );
      for (const entry of challenges.docs) {
        const challenge = entry.data();
        if (challenge.unit !== unit || timeOf(challenge.createdAt) > at) continue;
        matches.push({
          groupId: group.id,
          groupName: group.data().name,
          eventId: event.id,
          eventName: event.name,
          challengeId: entry.id,
          challengeLabel: challenge.label,
          periodKey: period.periodKey,
        });
      }
    }
  }
  return matches;
}
