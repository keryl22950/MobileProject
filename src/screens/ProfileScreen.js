import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import Screen from '../components/Screen';
import { subscribeToUserStats, getUserActivityCount, getUserActivityFeed } from '../services/users';
import { usePagedFeed } from '../hooks/usePagedFeed';
import FeedMore from '../components/FeedMore';
import ProfileMedals from '../components/ProfileMedals';
import { getActivityStreak, getProfileBadges, getProfileMedals } from '../utils/profileAchievements';

export default function ProfileScreen({ navigation }) {
  const { displayName, uid } = useAuth();
  const focused = useIsFocused();
  const [stats, setStats] = useState([]);
  const [historyCount, setHistoryCount] = useState(null);
  const feed = usePagedFeed(useMemo(() => getUserActivityFeed(uid), [uid]));
  const streak = getActivityStreak(feed.items, feed.hasMore);
  const badges = getProfileBadges(stats);
  const serverCount = historyCount?.uid === uid ? historyCount.count : null;
  const activityCount = Math.max(serverCount ?? 0, feed.items.length);
  const medals = getProfileMedals(stats, activityCount);

  useEffect(() => {
    const unsubscribe = subscribeToUserStats(uid, setStats);
    return unsubscribe;
  }, [uid]);

  useEffect(() => {
    if (!uid || !focused) return;
    let active = true;
    getUserActivityCount(uid)
      .then((count) => {
        if (active) setHistoryCount({ uid, count });
      })
      .catch(() => {
        // The visible history still provides a lower bound while offline.
      });
    return () => {
      active = false;
    };
  }, [uid, focused, stats]);

  return (
    <Screen style={styles.container}>
      <FlatList
        data={feed.items}
        keyExtractor={(item) => item.id}
        ListFooterComponent={<FeedMore {...feed} />}
        ListEmptyComponent={<Text style={styles.empty}>Aucune activité enregistrée encore.</Text>}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={styles.avatar}>👤</Text>
              <Text style={styles.name}>{displayName}</Text>
            </View>

            <Pressable style={styles.friendsButton} onPress={() => navigation.navigate('Friends')}>
              <Text style={styles.buttonText}>👥 Amis</Text>
            </Pressable>
            <Pressable style={styles.friendsButton} onPress={() => navigation.navigate('Account')}>
              <Text style={styles.buttonText}>Mon compte</Text>
            </Pressable>

            {streak.count > 0 && (
              <View style={[styles.row, styles.streak]}>
                <Text style={styles.icon}>🔥</Text>
                <Text style={styles.label}>Série d’activité</Text>
                <Text style={styles.value}>
                  {streak.incomplete ? 'Au moins ' : ''}
                  {streak.count} {streak.count === 1 ? 'jour' : 'jours'}
                </Text>
              </View>
            )}
            <Text style={styles.sectionTitle}>Médailles</Text>
            <ProfileMedals
              medals={medals}
              activityCountKnown={serverCount !== null && serverCount >= feed.items.length}
            />
            {badges.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Autres badges</Text>
                <View style={styles.badges}>
                  {badges.map((badge) => (
                    <View key={badge.id} style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {badge.icon} {badge.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            <Text style={styles.sectionTitle}>Accomplissements cumulés</Text>
            {stats.length === 0 ? (
              <Text style={styles.empty}>Aucune activité enregistrée encore.</Text>
            ) : (
              <View style={{ gap: spacing.sm }}>
                {stats.map((item) => (
                  <View key={item.id} style={styles.row}>
                    <Text style={styles.icon}>{item.icon}</Text>
                    <Text style={styles.label}>{item.label}</Text>
                    <Text style={styles.value}>
                      {(item.total || 0).toFixed(1)} {item.unit}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Historique</Text>
          </>
        }
        renderItem={({ item: a }) => {
          const date = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
          return (
            <View key={a.id} style={styles.historyRow}>
              <Text style={styles.icon}>{a.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{a.label}</Text>
                <Text style={styles.historyDate}>
                  {date.toLocaleDateString('fr-FR')} à{' '}
                  {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <Text style={styles.value}>
                +{a.value} {a.unit}
              </Text>
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  header: { alignItems: 'center', marginBottom: spacing.md },
  avatar: { fontSize: 48 },
  name: { color: colors.text, fontSize: 20, fontWeight: '700', marginTop: spacing.sm },
  friendsButton: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  sectionTitle: { color: colors.muted, fontSize: 13, marginBottom: spacing.sm, textTransform: 'uppercase' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: { fontSize: 24 },
  label: { color: colors.text, flex: 1, fontWeight: '600' },
  value: { color: colors.primary, fontWeight: '700' },
  streak: { marginBottom: spacing.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  badge: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  badgeText: { color: colors.text, fontWeight: '600' },
  buttonText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  historyDate: { color: colors.muted, fontSize: 11, marginTop: 2 },
});
