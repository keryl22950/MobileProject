const validId = (id) => typeof id === 'string' && id.length > 0 && id.length <= 180 && !id.includes('/');

export function notificationDestination(data) {
  if (!data) return null;
  if (data.kind === 'friend-request' || data.kind === 'group-invitation') return { name: 'Notifications' };
  const { groupId, eventId, periodKey } = data;
  if (!validId(groupId)) return null;
  if (data.kind === 'mention') return { name: 'Group', params: { groupId, section: 'chat' } };
  if (!validId(eventId)) return null;
  if (data.kind === 'deadline') return { name: 'Event', params: { groupId, eventId } };
  if (data.kind === 'result' && typeof periodKey === 'string' && /^P\d{1,12}$/.test(periodKey)) {
    return { name: 'EventHistory', params: { groupId, eventId, periodKey } };
  }
  return null;
}
