import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { subscribeToEvents } from '../services/events';
import { selectActiveEvents } from '../utils/dashboardEvents';

export function useDashboardEvents(groups) {
  const [snapshots, setSnapshots] = useState({});
  const [, tick] = useState(0);
  const groupIds = JSON.stringify(groups.map(({ id }) => id).sort());

  useEffect(() => {
    let current = true;
    const unsubs = JSON.parse(groupIds).map((id) =>
      subscribeToEvents(
        id,
        (events) => {
          if (current) setSnapshots((previous) => ({ ...previous, [id]: { events } }));
        },
        () => {
          if (current) setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], error: true } }));
        }
      )
    );
    const interval = setInterval(() => tick((value) => value + 1), 30000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick((value) => value + 1);
    });
    return () => {
      current = false;
      unsubs.forEach((unsubscribe) => unsubscribe());
      clearInterval(interval);
      listener.remove();
    };
  }, [groupIds]);

  return {
    active: selectActiveEvents(groups, snapshots, new Date()),
    pending: groups.some(({ id }) => !snapshots[id]),
    partial: groups.some(({ id }) => snapshots[id]?.error),
  };
}
