import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActivityRow from '../components/ActivityRow';
import FeedMore from '../components/FeedMore';
import { useAuth } from '../context/AuthContext';
import { usePagedFeed } from '../hooks/usePagedFeed';
import { getUserActivityFeed } from '../services/users';
import { colors, spacing, typography } from '../theme';

export default function ProfileHistoryScreen() {
  const { uid } = useAuth();
  const { bottom } = useSafeAreaInsets();
  const feed = usePagedFeed(useMemo(() => getUserActivityFeed(uid), [uid]));
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: bottom + spacing.md }]}
      data={feed.items}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => <ActivityRow item={item} showTime />}
      ListFooterComponent={<FeedMore {...feed} />}
      ListEmptyComponent={
        !feed.error && (
          <Text style={styles.detail}>
            {feed.feed ? 'Aucune activité enregistrée.' : 'Chargement de l’historique…'}
          </Text>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  detail: { ...typography.detail, color: colors.muted },
});
