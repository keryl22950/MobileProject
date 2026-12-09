import React, { useCallback, useMemo } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Button from '../components/Button';
import FeedMore from '../components/FeedMore';
import GroupInvitations from '../components/GroupInvitations';
import ProfileAvatar from '../components/ProfileAvatar';
import Screen from '../components/Screen';
import { useAuth } from '../context/AuthContext';
import { useNotificationInbox } from '../context/NotificationInboxContext';
import { usePagedFeed } from '../hooks/usePagedFeed';
import { notificationDestination } from '../navigation/notificationDestination';
import { acceptFriendRequest, dismissFriendRequest } from '../services/friendRequests';
import { markNotificationRead, notificationFeed } from '../services/notificationInbox';
import { colors, spacing, surfaces, typography } from '../theme';

export default function NotificationsScreen({ navigation }) {
  const { uid } = useAuth();
  const { requests, requestsFailed, setInboxOpen } = useNotificationInbox();
  const feed = usePagedFeed(useMemo(() => notificationFeed(uid), [uid]));
  useFocusEffect(
    useCallback(() => {
      setInboxOpen(true);
      return () => setInboxOpen(false);
    }, [setInboxOpen])
  );

  async function respond(sender, accepted) {
    try {
      if (accepted) await acceptFriendRequest(uid, sender);
      else await dismissFriendRequest(uid, sender);
    } catch (error) {
      Alert.alert('Demande indisponible', error.message);
    }
  }

  return (
    <Screen style={styles.screen}>
      <FlatList
        data={feed.items}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <GroupInvitations navigation={navigation} />
            {(requestsFailed || requests.length > 0) && (
              <Text style={styles.title} accessibilityRole="header">
                Demandes d’amis
              </Text>
            )}
            {requestsFailed && <Text style={styles.detail}>Demandes indisponibles.</Text>}
            {requests.map((request) => (
              <View style={styles.card} key={request.id}>
                <View style={styles.row}>
                  <ProfileAvatar uid={request.senderId} />
                  <Text style={[styles.label, styles.grow]}>{request.senderName}</Text>
                </View>
                <View style={styles.row}>
                  <Button label="Refuser" compact variant="quiet" onPress={() => respond(request.senderId, false)} />
                  <Button label="Accepter" compact onPress={() => respond(request.senderId, true)} />
                </View>
              </View>
            ))}
            <Text style={styles.title} accessibilityRole="header">
              Alertes
            </Text>
          </View>
        }
        ListEmptyComponent={
          !feed.error && <Text style={styles.detail}>{feed.feed ? 'Aucune alerte.' : 'Chargement des alertes…'}</Text>
        }
        ListFooterComponent={<FeedMore {...feed} label="Voir les alertes précédentes" />}
        renderItem={({ item }) => {
          const destination = notificationDestination(item.data);
          return (
            <Pressable
              accessibilityRole="button"
              style={[styles.card, !item.readAt && styles.unread]}
              onPress={() => {
                if (!item.readAt) void markNotificationRead(uid, item.id).catch(() => {});
                if (destination && destination.name !== 'Notifications')
                  navigation.push(destination.name, destination.params);
              }}
            >
              <Text style={styles.label}>{item.title}</Text>
              <Text style={styles.detail}>{item.body}</Text>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  header: { gap: spacing.md },
  title: { ...typography.section, color: colors.text },
  card: { ...surfaces.card, padding: spacing.md, gap: spacing.sm },
  unread: { borderWidth: 1, borderColor: colors.primary },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  label: { ...typography.label, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
});
