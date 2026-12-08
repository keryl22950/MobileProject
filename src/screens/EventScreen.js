import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, Alert } from 'react-native';
import { colors, spacing, surfaces, typography } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProgressTrack from '../components/ProgressTrack';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { subscribeToMembers } from '../services/groups';
import { subscribeToEvent, startEvent } from '../services/events';
import { deleteChallenge } from '../services/challenges';
import { useEventFill } from '../hooks/useEventFill';
import Countdown from '../components/Countdown';
import MountainProgress from '../components/MountainProgress';
import Screen from '../components/Screen';

function EventRetry({ message, onRetry }) {
  return (
    <View style={styles.retry}>
      <Text style={styles.hint}>{message}</Text>
      <Button label="Réessayer" onPress={onRetry} />
    </View>
  );
}

class EventRenderBoundary extends React.Component {
  state = { error: false };

  static getDerivedStateFromError() {
    return { error: true };
  }

  componentDidCatch(error, info) {
    console.warn('CoPeak — affichage de l’événement', error?.message ?? String(error), info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <EventRetry message={this.props.message} onRetry={() => this.setState({ error: false })} />;
  }
}

export default function EventScreen(props) {
  return (
    <EventRenderBoundary key={props.route.key} message="L’événement n’a pas pu s’afficher.">
      <EventContent {...props} />
    </EventRenderBoundary>
  );
}

function EventContent({ navigation, route }) {
  const { groupId, eventId } = route.params;
  const { uid } = useAuth();
  const [event, setEvent] = useState(null);
  const [members, setMembers] = useState([]);
  const [starting, setStarting] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [attempt, retry] = useState(0);
  const { challenges, fills, period, overallPct, reachedCount } = useEventFill(groupId, eventId, event);

  useEffect(() => {
    const u1 = subscribeToEvent(
      groupId,
      eventId,
      (nextEvent) => {
        setEvent(nextEvent);
        setLoadError(null);
      },
      () => setLoadError('Impossible de charger l’événement. Vérifie ta connexion et ton accès.'),
      () => {
        setEvent(null);
        setLoadError('Cet événement n’est plus disponible.');
      }
    );
    const u2 = subscribeToMembers(groupId, setMembers);
    return () => {
      u1();
      u2();
    };
  }, [groupId, eventId, attempt]);

  if (loadError) {
    return (
      <EventRetry
        message={loadError}
        onRetry={() => {
          setLoadError(null);
          retry((value) => value + 1);
        }}
      />
    );
  }

  if (!event) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const me = members.find((m) => m.id === uid);
  const isAdmin = me?.role === 'creator' || me?.role === 'admin';
  const isPending = event.status === 'pending';
  const started = period && !period.notStarted;

  async function handleStart() {
    setStarting(true);
    try {
      await startEvent({ groupId, eventId });
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally {
      setStarting(false);
    }
  }

  let countdownLabel = null;
  let countdownTarget = null;
  if (period?.notStarted) {
    countdownLabel =
      'Démarre le ' +
      period.periodEnd.toLocaleDateString('fr-FR') +
      ' à ' +
      period.periodEnd.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    countdownTarget = period.periodEnd;
  } else if (period) {
    countdownLabel = event.recurring ? `Période #${period.periodIndex + 1} — temps restant` : 'Temps restant';
    countdownTarget = period.periodEnd;
  }

  return (
    <Screen style={styles.container}>
      <FlatList
        data={challenges}
        removeClippedSubviews={false}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <View style={styles.header}>
              <Text style={styles.title}>{event.name}</Text>
              <Text style={styles.subtitle}>{event.recurring ? 'Récurrent' : 'Ponctuel'}</Text>
              {isPending && <Text style={styles.pending}>En attente de démarrage</Text>}
            </View>

            {started && challenges.length > 0 ? (
              <EventRenderBoundary key={period.periodKey} message="La carte de progression n’a pas pu s’afficher.">
                <MountainProgress
                  percent={overallPct}
                  reachedCount={reachedCount}
                  goalCount={challenges.length}
                  deadline={countdownTarget}
                  countdownLabel={countdownLabel}
                  trailSeed={JSON.stringify([groupId, eventId, period.periodKey])}
                />
              </EventRenderBoundary>
            ) : (
              countdownTarget && <Countdown target={countdownTarget} label={countdownLabel} warnOnDeadline={started} />
            )}

            {isPending && isAdmin && (
              <Button
                label="Démarrer l'événement"
                onPress={handleStart}
                disabled={starting}
                icon="play-outline"
                loading={starting}
              />
            )}
            {isPending && !isAdmin && <Text style={styles.hint}>En attente qu'un admin démarre cet événement.</Text>}

            <View style={styles.actionsRow}>
              <Button
                label="Stats cumulées"
                onPress={() => navigation.navigate('Stats', { groupId, eventId })}
                variant="secondary"
                compact
                icon="stats-chart-outline"
                style={{ flex: 1 }}
              />
              {isAdmin && (
                <Button
                  label="Modifier"
                  onPress={() => navigation.navigate('CreateEvent', { groupId, eventId })}
                  variant="quiet"
                  compact
                  icon="create-outline"
                  style={{ flex: 1 }}
                />
              )}
            </View>
            <Text style={styles.sectionTitle}>Challenges</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>Aucun challenge pour l'instant.</Text>}
        ListFooterComponent={
          isAdmin ? (
            <Button
              label="Nouveau challenge"
              onPress={() => navigation.navigate('CreateChallenge', { groupId, eventId })}
              icon="add-outline"
              variant={isPending ? 'secondary' : 'primary'}
            />
          ) : null
        }
        renderItem={({ item }) => {
          const fill = fills[item.id];
          const pct = fill?.pct || 0;
          return (
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.challengeCard, pressed && styles.pressed]}
              onPress={() =>
                navigation.navigate('Challenge', {
                  groupId,
                  eventId,
                  challengeId: item.id,
                  periodKey: started ? period.periodKey : undefined,
                  periodEnd: started ? period.periodEnd?.toISOString() : undefined,
                })
              }
              onLongPress={
                isAdmin
                  ? () => {
                      Alert.alert('Supprimer ce challenge ?', `"${item.label}" sera définitivement supprimé.`, [
                        { text: 'Annuler', style: 'cancel' },
                        {
                          text: 'Supprimer',
                          style: 'destructive',
                          onPress: async () => {
                            try {
                              await deleteChallenge({ groupId, eventId, challengeId: item.id });
                            } catch (err) {
                              Alert.alert('Erreur', err.message);
                            }
                          },
                        },
                      ]);
                    }
                  : undefined
              }
            >
              <View style={styles.challengeHeading}>
                <Text style={styles.challengeIcon}>{item.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.challengeLabel}>{item.label}</Text>
                  <Text style={styles.challengeSub}>
                    {started && fill
                      ? `${fill.sum.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} / ${fill.target || '—'} ${item.unit}`
                      : `Objectif : ${item.target} ${item.unit}`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </View>
              {started && <ProgressTrack percent={pct} />}
              {started && <Text style={styles.challengeSub}>{fill?.reached ? 'Objectif atteint' : `${pct} %`}</Text>}
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.md, gap: spacing.sm },
  listHeader: { gap: spacing.md },
  header: { gap: spacing.xs },
  title: { ...typography.page, color: colors.text },
  subtitle: { ...typography.detail, color: colors.muted },
  pending: { ...typography.detail, color: colors.muted, fontWeight: '600' },
  hint: { ...typography.detail, color: colors.muted },
  retry: {
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    minHeight: 112,
  },

  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sectionTitle: { ...typography.section, color: colors.text },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  challengeCard: {
    ...surfaces.card,
    gap: spacing.sm,
    padding: spacing.md,
  },
  challengeHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.8 },
  challengeIcon: { fontSize: 26 },
  challengeLabel: { ...typography.label, color: colors.text },
  challengeSub: { ...typography.detail, color: colors.muted, marginTop: 2 },
});
