import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Share, ActivityIndicator, Alert, Keyboard } from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import { useIsFocused } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, surfaces, typography } from '../theme';
import { useAuth } from '../context/AuthContext';
import { subscribeToGroup, subscribeToMembers, leaveGroup } from '../services/groups';
import { subscribeToEvents, deleteEvent } from '../services/events';
import { useEventFill } from '../hooks/useEventFill';
import Screen from '../components/Screen';
import ActionMenu from '../components/ActionMenu';
import Button from '../components/Button';
import Countdown from '../components/Countdown';
import ProgressTrack from '../components/ProgressTrack';
import SurfaceGradient from '../components/SurfaceGradient';
import ChatScreen from './ChatScreen';
import MembersScreen from './MembersScreen';

const sections = ['Événements', 'Discussion', 'Membres'];

function EventCard({ groupId, event, onPress, onMenu }) {
  const { overallPct, period, ended } = useEventFill(groupId, event.id, event);
  const subtitle = !period
    ? 'En attente de démarrage'
    : period.notStarted
      ? `Débute le ${period.periodEnd.toLocaleDateString('fr-FR')}`
      : ended
        ? 'Terminé'
        : `${overallPct === 100 ? 'Objectifs atteints' : `${overallPct} %`} · ${event.recurring ? 'Récurrent' : 'Ponctuel'}`;
  return (
    <View style={styles.card}>
      <SurfaceGradient tone="card" />
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.cardLink}>
        <Ionicons name="calendar-outline" color={colors.primary} size={22} />
        <View style={styles.grow}>
          <Text style={styles.cardTitle}>{event.name}</Text>
          <Text style={styles.hint}>{subtitle}</Text>
          {period && !period.notStarted && (
            <View style={styles.progress}>
              <ProgressTrack percent={overallPct} />
              {!ended && <Countdown target={period.periodEnd} summary warnOnDeadline />}
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" color={colors.muted} size={18} />
      </Pressable>
      {onMenu && (
        <Button
          label={`Actions pour ${event.name}`}
          iconOnly
          icon="ellipsis-horizontal"
          variant="quiet"
          onPress={onMenu}
        />
      )}
    </View>
  );
}

export default function GroupScreen({ navigation, route }) {
  return (
    <GroupContent
      key={route.params.groupId}
      groupId={route.params.groupId}
      navigation={navigation}
      openChat={route.params.section === 'chat'}
    />
  );
}

function GroupContent({ groupId, navigation, openChat }) {
  const { uid } = useAuth();
  const headerHeight = useHeaderHeight();
  const focused = useIsFocused();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState({});
  const [menu, setMenu] = useState(null);
  const [section, setSection] = useState(openChat ? 1 : 0);
  const [chatOpened, setChatOpened] = useState(openChat);
  const [attempt, setAttempt] = useState(0);
  const leaving = useRef(false);

  useEffect(() => {
    const report = (key, value) => setError((previous) => ({ ...previous, [key]: value }));
    const u1 = subscribeToGroup(
      groupId,
      (value) => {
        setGroup(value);
        report('group', !value);
      },
      () => report('group', true),
      () => report('group', true)
    );
    const u2 = subscribeToMembers(
      groupId,
      (value) => {
        setMembers(value);
        report('members', false);
      },
      () => report('members', true)
    );
    const u3 = subscribeToEvents(groupId, setEvents, () => report('events', true));
    return () => {
      u1();
      u2();
      u3();
    };
  }, [groupId, attempt]);

  const role = members.find((member) => member.id === uid)?.role;
  const isAdmin = role === 'creator' || role === 'admin';
  const retry = () => {
    setError({});
    setAttempt((value) => value + 1);
  };

  function handleShare() {
    Share.share({
      message: `Rejoins mon groupe « ${group.name} » !\n\nchallengeapp://join/${group.inviteCode}\nCode : ${group.inviteCode}`,
    }).catch(() => Alert.alert('Partage indisponible', `Code d’invitation : ${group.inviteCode}`));
  }

  function handleLeave() {
    Alert.alert(
      `Quitter « ${group.name} » ?`,
      'Si tu as créé le groupe, un autre membre reprendra ton rôle. Si tu es la dernière personne du groupe, il sera supprimé.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: async () => {
            if (leaving.current) return;
            leaving.current = true;
            try {
              await leaveGroup({ groupId, uid });
              navigation.navigate('Main', { screen: 'Groups' });
            } catch (error) {
              Alert.alert('Impossible de quitter le groupe', error.message);
            } finally {
              leaving.current = false;
            }
          },
        },
      ]
    );
  }

  function handleDelete(event) {
    Alert.alert('Supprimer cet événement ?', `« ${event.name} » sera définitivement supprimé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          deleteEvent({ groupId, eventId: event.id }).catch((error) =>
            Alert.alert('Suppression impossible', error.message)
          ),
      },
    ]);
  }

  if (!group || error.group) {
    return (
      <Screen style={[styles.screen, styles.center]}>
        {error.group ? (
          <>
            <Text style={styles.hint}>Ce groupe est indisponible.</Text>
            <Button label="Réessayer" onPress={retry} variant="quiet" />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </Screen>
    );
  }

  return (
    <Screen style={styles.screen} keyboardAvoidance={{ enabled: focused && section === 1, offset: headerHeight }}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.grow}>
            <Text accessibilityRole="header" style={styles.title}>
              {group.name}
            </Text>
            <Text style={styles.hint}>{group.memberIds?.length ?? members.length} membre(s)</Text>
          </View>
          <Button label="Inviter" onPress={() => setMenu('invite')} variant="quiet" compact />
          <Button
            label="Options du groupe"
            iconOnly
            icon="ellipsis-horizontal"
            variant="quiet"
            onPress={() => setMenu('group')}
          />
        </View>
        <View style={styles.tabs} accessibilityRole="tablist">
          {sections.map((label, index) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: section === index }}
              style={[styles.tab, section === index && styles.tabSelected]}
              onPress={() => {
                if (index !== section) Keyboard.dismiss();
                if (index === 1) setChatOpened(true);
                setSection(index);
              }}
            >
              <Text style={[styles.tabLabel, section === index && styles.link]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.grow, section !== 0 && styles.hidden]}>
        <FlatList
          data={events ?? []}
          keyExtractor={({ id }) => id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <View style={styles.sectionHeader}>
                <Button
                  label="Historique"
                  icon="time-outline"
                  variant="secondary"
                  compact
                  onPress={() => navigation.navigate('Historique', { groupId })}
                />
                <Button
                  label="Stats cumulées"
                  icon="stats-chart-outline"
                  variant="secondary"
                  compact
                  onPress={() => navigation.navigate('Stats', { groupId })}
                />
              </View>
              <View style={styles.sectionHeader}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Événements
                </Text>
                {isAdmin && (
                  <Button
                    label="Créer un événement"
                    onPress={() => navigation.navigate('CreateEvent', { groupId })}
                    icon="add-outline"
                    compact
                  />
                )}
                {error.events && <Button label="Événements indisponibles. Réessayer" onPress={retry} variant="quiet" />}
              </View>
            </View>
          }
          ListEmptyComponent={
            !error.events && (
              <Text style={styles.hint}>
                {events ? 'Aucun événement pour le moment.' : 'Chargement des événements…'}
              </Text>
            )
          }
          renderItem={({ item }) => (
            <EventCard
              groupId={groupId}
              event={item}
              onPress={() => navigation.navigate('Event', { groupId, eventId: item.id })}
              onMenu={isAdmin ? () => setMenu(item) : undefined}
            />
          )}
        />
      </View>
      {chatOpened && (
        <View style={[styles.grow, section !== 1 && styles.hidden]}>
          <ChatScreen groupId={groupId} members={members} />
        </View>
      )}
      {section === 2 &&
        (error.members ? (
          <Button label="Membres indisponibles. Réessayer" onPress={retry} variant="quiet" />
        ) : (
          <MembersScreen groupId={groupId} members={members} navigation={navigation} />
        ))}
      {menu && (
        <ActionMenu
          title={menu === 'invite' ? 'Inviter' : menu === 'group' ? group.name : menu.name}
          onClose={() => setMenu(null)}
          actions={
            menu === 'invite'
              ? [
                  {
                    label: 'Inviter des amis',
                    icon: 'person-add-outline',
                    onPress: () => navigation.navigate('InviteGroupFriends', { groupId }),
                  },
                  { label: 'Partager le lien', icon: 'share-outline', onPress: handleShare },
                ]
              : menu === 'group'
                ? [
                    ...(isAdmin
                      ? [
                          {
                            label: 'Modifier le groupe',
                            icon: 'create-outline',
                            onPress: () => navigation.navigate('CreateGroup', { groupId }),
                          },
                        ]
                      : []),
                    { label: 'Quitter le groupe', icon: 'exit-outline', destructive: true, onPress: handleLeave },
                  ]
                : isAdmin
                  ? [
                      {
                        label: 'Modifier l’événement',
                        icon: 'create-outline',
                        onPress: () => navigation.navigate('CreateEvent', { groupId, eventId: menu.id }),
                      },
                      {
                        label: 'Supprimer l’événement',
                        icon: 'trash-outline',
                        destructive: true,
                        onPress: () => handleDelete(menu),
                      },
                    ]
                  : []
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  grow: { flex: 1 },
  hidden: { display: 'none' },
  center: { justifyContent: 'center', alignItems: 'center', padding: spacing.md },
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.page, color: colors.text },
  hint: { ...typography.detail, color: colors.muted },
  link: { color: colors.primary, fontWeight: '700' },

  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 12, padding: 2 },
  tab: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xs,
    borderRadius: 10,
  },
  tabSelected: { backgroundColor: colors.background },
  tabLabel: { ...typography.detail, color: colors.muted, textAlign: 'center', fontWeight: '600' },
  list: { padding: spacing.md, gap: spacing.sm },
  listHeader: { gap: spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitle: { ...typography.section, color: colors.text },

  card: { ...surfaces.card, flexDirection: 'row', alignItems: 'center' },
  cardLink: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm },
  cardTitle: { ...typography.label, color: colors.text },
  progress: { marginTop: spacing.sm, gap: spacing.xs },
});
