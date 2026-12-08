import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useMyGroups } from '../hooks/useMyGroups';
import { useDashboardEvents } from '../hooks/useDashboardEvents';
import { useEventFill } from '../hooks/useEventFill';
import { usePagedFeed } from '../hooks/usePagedFeed';
import { getUserActivityFeed } from '../services/users';
import { colors, spacing } from '../theme';
import AppUpdateBanner from '../components/AppUpdateBanner';
import GroupInvitations from '../components/GroupInvitations';
import PendingActivities from '../components/PendingActivities';
import PrimaryButton from '../components/PrimaryButton';

function ActiveEvent({ group, event, navigation }) {
  const { overallPct, period } = useEventFill(group.id, event.id, event);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => navigation.navigate('Event', { groupId: group.id, eventId: event.id })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text style={styles.detail}>{group.name}</Text>
          <Text style={styles.name}>{event.name}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${overallPct}%` }]} />
      </View>
      <Text style={styles.detail}>
        {overallPct} % · Échéance{' '}
        {period?.periodEnd.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen({ navigation }) {
  const { uid } = useAuth();
  const focused = useIsFocused();
  const { groups, loading, error: groupsError } = useMyGroups();
  const { active, pending, partial } = useDashboardEvents(groups);
  const recent = usePagedFeed(useMemo(() => (focused ? getUserActivityFeed(uid, 3) : null), [focused, uid]));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <PrimaryButton style={styles.add} onPress={() => navigation.navigate('QuickLog')}>
        <Text style={styles.addLabel}>+ Enregistrer une activité</Text>
      </PrimaryButton>
      <AppUpdateBanner />
      <GroupInvitations navigation={navigation} />
      <PendingActivities uid={uid} />

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.title}>
          Défis en cours
        </Text>
        {focused &&
          active.map(({ group, event }) => (
            <ActiveEvent
              key={JSON.stringify([group.id, event.id])}
              group={group}
              event={event}
              navigation={navigation}
            />
          ))}
        {(groupsError || partial) && (
          <Text style={styles.detail}>Certains défis sont indisponibles. Vérifie ta connexion.</Text>
        )}
        {!active.length && !groupsError && !partial && (
          <Text style={styles.detail}>{loading || pending ? 'Chargement des défis…' : 'Aucun défi en cours.'}</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.title}>
          Activités récentes
        </Text>
        {recent.items.map((item) => {
          const date = item.createdAt?.toDate?.() ?? new Date(item.createdAt);
          return (
            <View style={[styles.card, styles.row]} key={item.id}>
              <Text style={styles.activityIcon}>{item.icon}</Text>
              <View style={styles.grow}>
                <Text style={styles.name}>{item.label}</Text>
                <Text style={styles.detail}>{date.toLocaleDateString('fr-FR')}</Text>
              </View>
              <Text style={styles.value}>
                {item.value} {item.unit}
              </Text>
            </View>
          );
        })}
        {recent.error ? (
          <Text style={styles.detail}>{recent.error}</Text>
        ) : (
          !recent.items.length && (
            <Text style={styles.detail}>
              {recent.feed ? 'Aucune activité enregistrée.' : 'Chargement des activités…'}
            </Text>
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  add: { borderRadius: 12, padding: spacing.md, alignItems: 'center', marginBottom: spacing.sm },
  addLabel: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  section: { gap: spacing.sm, marginTop: spacing.md },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 14 },
  value: { color: colors.primary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
  activityIcon: { fontSize: 22 },
  pressed: { opacity: 0.8 },
});
