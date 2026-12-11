import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useMyGroups } from '../hooks/useMyGroups';
import { useDashboardEvents } from '../hooks/useDashboardEvents';
import { useEventFill } from '../hooks/useEventFill';
import { useNotificationPermissionOffer } from '../hooks/useNotificationPermissionOffer';
import { usePagedFeed } from '../hooks/usePagedFeed';
import { getRecentNonStepActivities } from '../services/users';
import { colors, spacing, surfaces, typography } from '../theme';
import AppUpdateBanner from '../components/AppUpdateBanner';
import PendingActivities from '../components/PendingActivities';
import Button from '../components/Button';
import ActivityRow from '../components/ActivityRow';
import Countdown from '../components/Countdown';
import ProgressTrack from '../components/ProgressTrack';
import SurfaceGradient from '../components/SurfaceGradient';

function ActiveEvent({ group, event, navigation }) {
  const { overallPct, period } = useEventFill(group.id, event.id, event);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => navigation.navigate('Event', { groupId: group.id, eventId: event.id })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <SurfaceGradient tone="card" />
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text style={styles.detail}>{group.name}</Text>
          <Text style={styles.name}>{event.name}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
      <ProgressTrack percent={overallPct} />
      <View style={styles.progressMeta}>
        <Text style={styles.progressLabel}>{overallPct === 100 ? 'Objectifs atteints' : `${overallPct} %`}</Text>
        <Countdown target={period?.periodEnd} summary warnOnDeadline />
      </View>
    </Pressable>
  );
}

export default function HomeScreen({ navigation }) {
  const { uid } = useAuth();
  useNotificationPermissionOffer(uid);
  const focused = useIsFocused();
  const { groups, loading, error: groupsError } = useMyGroups();
  const { active, pending, partial } = useDashboardEvents(groups);
  const recent = usePagedFeed(useMemo(() => (focused ? getRecentNonStepActivities(uid) : null), [focused, uid]));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Button
        label="Enregistrer une activité"
        onPress={() => navigation.navigate('QuickLog')}
        icon="add-outline"
        style={{ marginBottom: spacing.sm }}
      />
      <AppUpdateBanner onViewNotes={(upcoming) => navigation.navigate('ReleaseNotes', { upcoming })} />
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
        {recent.items.map((item) => (
          <ActivityRow key={item.id} item={item} />
        ))}
        {recent.error ? (
          <Text style={styles.detail}>{recent.error}</Text>
        ) : (
          !recent.items.length && (
            <Text style={styles.detail}>{recent.feed ? 'Aucune séance à afficher.' : 'Chargement des activités…'}</Text>
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.sm },

  section: { gap: spacing.sm, marginTop: spacing.md },
  title: { ...typography.section, color: colors.text },
  card: { ...surfaces.card, padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  name: { ...typography.label, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
  progressMeta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs },
  progressLabel: { ...typography.detail, color: colors.text, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
