const sources = ['alerts', 'requests', 'invitations'];

export const notificationBadgeKey = (uid) => `notification-badge:v1:${encodeURIComponent(uid)}`;

export function parseInboxSeen(value) {
  let saved;
  try {
    saved = JSON.parse(value);
  } catch {
    saved = null;
  }
  return Object.fromEntries(
    sources.map((source) => {
      const time = saved?.[source];
      return [source, Number.isFinite(time) && time > 0 ? time : 0];
    })
  );
}

export function inboxBadge(items, seen) {
  const nextSeen = { ...seen };
  let count = 0;
  for (const source of sources) {
    for (const item of items[source]) {
      const time = item.createdAt?.toMillis?.();
      if (!Number.isFinite(time) || time <= seen[source]) continue;
      nextSeen[source] = Math.max(time, nextSeen[source]);
      // Requests and invitations already appear as actionable items in this inbox.
      if (source !== 'alerts' || (!item.readAt && !['friends', 'invitations'].includes(item.category))) count++;
    }
  }
  return { count, nextSeen };
}

export function updateInbox(state, patch) {
  const next = { ...state, ...patch };
  if (!next.open || !next.active || !next.seen) return next;
  const { nextSeen } = inboxBadge(next, next.seen);
  return sources.some((source) => nextSeen[source] !== next.seen[source]) ? { ...next, seen: nextSeen } : next;
}
