import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Share, ActivityIndicator, Alert } from 'react-native';
import { colors, spacing } from '../theme';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../context/AuthContext';
import { subscribeToGroup, subscribeToMembers, leaveGroup } from '../services/groups';
import { subscribeToEvents, getCurrentPeriod, deleteEvent } from '../services/events';
import { useEventFill } from '../hooks/useEventFill';
import Screen from '../components/Screen';

function EventCard({ groupId, event, isAdmin, onPress, onDelete }) {
  const { overallPct, allGoalsReached } = useEventFill(groupId, event.id, event);
  const period = getCurrentPeriod(event);
  const started = period && !period.notStarted;

  let subtitle;
  if (event.status === 'pending') {
    subtitle = 'En attente de démarrage';
  } else if (period?.notStarted) {
    subtitle = `Débute le ${period.periodEnd.toLocaleDateString('fr-FR')} à ${period.periodEnd.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  } else if (event.recurring) {
    subtitle = `Récurrent · période #${period.periodIndex + 1} · ${overallPct}%`;
  } else {
    subtitle = `Ponctuel · en cours · ${overallPct}%`;
  }

  return (
    <Pressable style={styles.card} onPress={onPress} onLongPress={isAdmin ? onDelete : undefined}>
      {started && (
        <View style={styles.cardClip}>
          <View
            style={[
              styles.cardFill,
              { width: `${overallPct}%`, backgroundColor: allGoalsReached ? colors.success : colors.primary },
            ]}
          />
        </View>
      )}
      <Text style={styles.cardIcon}>{event.recurring ? '🔁' : '📅'}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{event.name}</Text>
        <Text style={styles.cardSubtitle}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

export default function GroupScreen({ navigation, route }) {
  const { groupId } = route.params;
  const { uid } = useAuth();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    const u1 = subscribeToGroup(groupId, setGroup);
    const u2 = subscribeToMembers(groupId, setMembers);
    const u3 = subscribeToEvents(groupId, setEvents);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [groupId]);

  if (!group) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const me = members.find((m) => m.id === uid);
  const isAdmin = me?.role === 'creator' || me?.role === 'admin';

  function handleShare() {
    const deepLink = `challengeapp://join/${group.inviteCode}`;
    Share.share({
      message: `Rejoins mon groupe "${group.name}" !\n\nSi tu as déjà l'app : ${deepLink}\nSinon installe l'app, puis entre ce code : ${group.inviteCode}`,
    });
  }

  function handleLeaveGroup() {
    Alert.alert(
      `Quitter "${group.name}" ?`,
      'Si tu es le créateur du groupe, un autre admin (ou à défaut un participant) reprendra automatiquement ce rôle. Si tu es la dernière personne du groupe, il sera entièrement supprimé.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveGroup({ groupId, uid });
              navigation.navigate('Home');
            } catch (err) {
              Alert.alert('Erreur', err.message);
            }
          },
        },
      ]
    );
  }

  return (
    <Screen style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.groupTitle}>👥 {group.name}</Text>
        <Text style={styles.code}>
          Code : {group.inviteCode} · {members.length} membres
        </Text>
      </View>

      <View style={styles.topActions}>
        {isAdmin && (
          <Pressable onPress={() => navigation.navigate('CreateGroup', { groupId })}>
            <Text style={{ fontSize: 20 }}>✏️</Text>
          </Pressable>
        )}
        <Pressable onPress={handleLeaveGroup}>
          <Text style={{ fontSize: 20 }}>🚪</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.buttonSecondary, { flex: 1 }]}
          onPress={() => navigation.navigate('Members', { groupId })}
        >
          <Text style={styles.buttonText}>👤 Membres</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.buttonSecondary, { flex: 1 }]}
          onPress={() => navigation.navigate('Chat', { groupId })}
        >
          <Text style={styles.buttonText}>💬 Chat</Text>
        </Pressable>
        <Pressable
          style={[styles.button, styles.buttonSecondary, { flex: 1 }]}
          onPress={() => navigation.navigate('Historique', { groupId })}
        >
          <Text style={styles.buttonText}>🕓 Historique</Text>
        </Pressable>
      </View>
      <Pressable style={[styles.button, styles.buttonSecondary, { marginBottom: spacing.md }]} onPress={handleShare}>
        <Text style={styles.buttonText}>📤 Inviter avec le code</Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Événements</Text>
      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: spacing.sm }}
        ListEmptyComponent={<Text style={styles.empty}>Aucun événement pour l'instant.</Text>}
        javascript
        renderItem={({ item }) => (
          <EventCard
            groupId={groupId}
            event={item}
            isAdmin={isAdmin}
            onPress={() => navigation.navigate('Event', { groupId, eventId: item.id })}
            onDelete={() => {
              Alert.alert('Supprimer cet événement ?', `"${item.name}" sera définitivement supprimé.`, [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Supprimer',
                  style: 'destructive',
                  onPress: () => deleteEvent({ groupId, eventId: item.id }),
                },
              ]);
            }}
          />
        )}
      />

      {isAdmin && (
        <PrimaryButton
          style={[styles.button, { marginTop: spacing.md }]}
          onPress={() => navigation.navigate('CreateEvent', { groupId })}
        >
          <Text style={[styles.buttonText, styles.primaryLabel]}>+ Nouvel événement</Text>
        </PrimaryButton>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  header: { marginBottom: spacing.md },
  groupTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  code: { color: colors.muted, fontSize: 12, marginTop: 4 },
  topActions: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  sectionTitle: { color: colors.muted, fontSize: 13, marginBottom: spacing.sm, textTransform: 'uppercase' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  cardClip: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 12, overflow: 'hidden' },
  cardFill: { position: 'absolute', left: 0, top: 0, bottom: 0, opacity: 0.06 },
  cardIcon: { fontSize: 26 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  cardSubtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
  button: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  buttonSecondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  buttonText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  primaryLabel: { color: colors.onPrimary },
});
