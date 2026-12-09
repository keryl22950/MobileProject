import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { eventRef, readGroupEvents } from './eventStorage';
import { getCurrentPeriod } from './events';
import { getChallengeFill } from '../utils/eventProgress';
import { rankProgress } from '../utils/challengeRanking';
import { groupActivityTotals, periodBounds } from '../utils/groupResults';

async function readCollection(ref) {
  return (await getDocs(ref)).docs.map((row) => ({ ...row.data(), id: row.id }));
}

const challengeCollection = (groupId, eventId) => collection(eventRef(groupId, eventId), 'challenges');
const periodRef = (groupId, eventId, challengeId, periodKey) =>
  doc(challengeCollection(groupId, eventId), challengeId, 'periods', periodKey);

export async function savedPeriodTarget({ groupId, eventId, event, challenge, periodKey }) {
  if (!event.dynamicTarget) return challenge.target;
  return (await getDoc(periodRef(groupId, eventId, challenge.id, periodKey))).data()?.target ?? null;
}

export async function readPeriodResults(groupId, eventId, periodKey, at = new Date()) {
  const event = (await getDoc(eventRef(groupId, eventId))).data();
  const index = /^P\d+$/.test(periodKey) ? Number(periodKey.slice(1)) : -1;
  const bounds = periodBounds(event, index, at);
  if (!bounds || +bounds.end > +at) throw new Error('Ces résultats ne sont pas encore disponibles.');
  const challenges = await readCollection(challengeCollection(groupId, eventId));
  const results = await Promise.all(
    challenges.map(async (challenge) => {
      const [rows, target] = await Promise.all([
        readCollection(collection(periodRef(groupId, eventId, challenge.id, periodKey), 'progress')),
        savedPeriodTarget({ groupId, eventId, event, challenge, periodKey }),
      ]);
      return { ...challenge, ...getChallengeFill(rows, target), target, ranking: rankProgress(rows) };
    })
  );
  return { name: event.name, ...bounds, results };
}

export async function readGroupTotals(groupId, at = new Date(), periodsPerEvent = 60) {
  const events = await readGroupEvents(groupId);
  const reads = [];
  let hasOlder = false;
  for (const event of events) {
    const period = getCurrentPeriod(event, at);
    if (!period || period.notStarted) continue;
    const challenges = await readCollection(challengeCollection(groupId, event.id));
    const first = Math.max(0, period.periodIndex + 1 - periodsPerEvent);
    if (challenges.length && first > 0) hasOlder = true;
    for (const challenge of challenges) {
      for (let index = period.periodIndex; index >= first; index--) {
        const periodKey = `P${index}`;
        const ref = collection(periodRef(groupId, event.id, challenge.id, periodKey), 'activities');
        reads.push(async () => ({ path: ref.path, challenge, rows: await readCollection(ref) }));
      }
    }
  }
  const journals = [];
  for (let offset = 0; offset < reads.length; offset += 10) {
    journals.push(...(await Promise.all(reads.slice(offset, offset + 10).map((read) => read()))));
  }
  return { totals: groupActivityTotals(journals), hasOlder };
}
