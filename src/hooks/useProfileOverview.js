import { useEffect, useMemo, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { getUserActivityCount, getUserActivityFeed, subscribeToUserStats } from '../services/users';
import { getActivityStreak, getProfileMedals } from '../utils/profileAchievements';
import { usePagedFeed } from './usePagedFeed';

export function useProfileOverview(uid) {
  const focused = useIsFocused();
  const [stats, setStats] = useState([]);
  const [statsError, setStatsError] = useState(false);
  const [serverCount, setServerCount] = useState(null);
  const feed = usePagedFeed(useMemo(() => getUserActivityFeed(uid), [uid]));
  const latestActivityId = feed.items[0]?.id;

  useEffect(() => subscribeToUserStats(uid, setStats, () => setStatsError(true)), [uid]);
  useEffect(() => {
    if (!focused) return;
    let active = true;
    getUserActivityCount(uid)
      .then((count) => {
        if (active) setServerCount(count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [uid, focused, stats, latestActivityId]);

  const activityCount = Math.max(serverCount ?? 0, feed.items.length);
  const countKnown = serverCount !== null && serverCount >= feed.items.length;
  return {
    activityCount,
    countKnown,
    stats,
    statsError,
    streak: getActivityStreak(feed.items, feed.hasMore),
    medals: getProfileMedals(stats, activityCount),
    feed,
  };
}
