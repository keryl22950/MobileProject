import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, SectionList, ActivityIndicator } from 'react-native';
import { colors, deadlineWarningMs, spacing, surfaces, typography } from '../theme';
import Button from '../components/Button';
import ProgressTrack from '../components/ProgressTrack';
import { useAuth } from '../context/AuthContext';
import { subscribeToChallenge, subscribeToProgress, getChallengeActivityFeed } from '../services/challenges';
import { usePagedFeed } from '../hooks/usePagedFeed';
import FeedMore from '../components/FeedMore';
import { subscribeToMembers } from '../services/groups';
import { getCurrentPeriod, subscribeToEvent } from '../services/events';
import { getEffectiveTarget } from '../services/dynamicTargets';
import { savedPeriodTarget } from '../services/groupResults';
import Screen from '../components/Screen';
import { rankProgress } from '../utils/challengeRanking';
import { getChallengeFill } from '../utils/eventProgress';

function formatTimeLeft(deadline, now) {
  if (!Number.isFinite(deadline)) return '';
  const diffMs = deadline - now;
  if (diffMs <= 0) return 'Terminé';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}j ${hours % 24}h restantes`;
  if (hours === 0) return `${Math.ceil(diffMs / 60000)} min restantes`;
  return `${hours}h restantes`;
}

function formatDate(ts) {
  if (!ts) return '';
  const date = ts?.toDate ? ts.toDate() : new Date(ts);
  return (
    date.toLocaleDateString('fr-FR') + ' à ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  );
}

export default function ChallengeScreen({ navigation, route }) {
  const { groupId, eventId, challengeId, periodKey, periodEnd, readOnly } = route.params;
  const { uid } = useAuth();

  // ⚠️ Tous les hooks (useState / useEffect) doivent rester AVANT le "return" anticipé plus bas.
  const [challenge, setChallenge] = useState(null);
  const [progress, setProgress] = useState([]);
  const feed = usePagedFeed(
    useMemo(
      () => (periodKey ? getChallengeActivityFeed(groupId, eventId, challengeId, periodKey) : null),
      [groupId, eventId, challengeId, periodKey]
    )
  );
  const [members, setMembers] = useState([]);
  const [event, setEvent] = useState(null);
  const [target, setTarget] = useState(null);
  const [now, setNow] = useState(Date.now);
  const currentPeriod = getCurrentPeriod(event, new Date(now));
  const deadline =
    currentPeriod && periodKey && currentPeriod.periodKey === periodKey
      ? currentPeriod.periodEnd.getTime()
      : Date.parse(periodEnd);
  const finished =
    !!periodKey && (readOnly || currentPeriod?.periodIndex > Number(periodKey.slice(1)) || deadline <= now);

  useEffect(() => {
    if (!periodKey || finished || !Number.isFinite(deadline)) return;
    const wait = Math.max(0, Math.min(60_000, deadline - Date.now()));
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [deadline, finished, now, periodKey]);

  useEffect(() => {
    const u1 = subscribeToChallenge(groupId, eventId, challengeId, setChallenge);
    const u2 = subscribeToMembers(groupId, setMembers);
    const u3 = subscribeToEvent(groupId, eventId, setEvent);
    let u4 = () => {};
    if (periodKey) {
      u4 = subscribeToProgress(groupId, eventId, challengeId, periodKey, setProgress);
    }
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [groupId, eventId, challengeId, periodKey]);

  useEffect(() => {
    if (!challenge || !event || !periodKey) return;
    let cancelled = false;
    const resolveTarget = finished ? savedPeriodTarget : getEffectiveTarget;
    resolveTarget({ groupId, eventId, event, challenge, periodKey })
      .then((t) => {
        if (!cancelled) setTarget(t);
      })
      .catch(() => {
        if (!cancelled) setTarget(finished && event.dynamicTarget ? null : challenge.target);
      });
    return () => {
      cancelled = true;
    };
    // Dépendances volontairement réduites : on ne relance le calcul que si l'objectif de base,
    // le mode dynamique, le pas d'ajustement ou la période changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge?.target, event?.dynamicTarget, event?.adaptStep, periodKey, finished]);

  if (!challenge) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const me = members.find((m) => m.id === uid);
  const isAdmin = me?.role === 'creator' || me?.role === 'admin';
  const effectiveTarget = finished && event?.dynamicTarget ? target : (target ?? challenge.target);
  const sorted = rankProgress(progress);
  const { sum: total, pct, reached: goalReached } = getChallengeFill(sorted, effectiveTarget);
  const remaining = Math.max(0, effectiveTarget - total);
  const winners = finished ? sorted.filter((row) => row.rank === 1 && row.score > 0) : [];
  const sections = periodKey
    ? [
        { key: 'ranking', title: finished ? 'Contributions (historique)' : 'Contributions', data: sorted },
        { key: 'activities', title: 'Activités récentes', data: feed.items },
      ]
    : [];

  return (
    <Screen style={styles.container}>
      <SectionList
        sections={sections}
        stickySectionHeadersEnabled={false}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.challengeTitle}>
              {challenge.icon} {challenge.label}
            </Text>
            {periodKey && (
              <Text
                style={[styles.timeLeft, !finished && deadline - now <= deadlineWarningMs && styles.deadlineWarning]}
              >
                {finished ? 'Terminé' : formatTimeLeft(deadline, now)}
              </Text>
            )}
            {event?.dynamicTarget && <Text style={styles.detail}>Objectif dynamique</Text>}
            {!readOnly && isAdmin && (
              <Button
                label="Modifier"
                onPress={() => navigation.navigate('CreateChallenge', { groupId, eventId, challengeId })}
                variant="quiet"
                compact
                icon="create-outline"
                style={styles.edit}
              />
            )}
            {periodKey ? (
              <View style={styles.totalCard}>
                {effectiveTarget != null && (
                  <>
                    <Text style={styles.metric}>{pct} %</Text>
                    <ProgressTrack percent={pct} />
                  </>
                )}
                <Text style={styles.totalText}>
                  {total.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
                  {effectiveTarget != null ? ` / ${effectiveTarget}` : ''} {challenge.unit}
                </Text>
                <Text style={styles.detail}>
                  {effectiveTarget == null
                    ? 'Objectif historique indisponible'
                    : goalReached
                      ? 'Objectif atteint'
                      : 'Reste ' +
                        remaining.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) +
                        ' ' +
                        challenge.unit}
                </Text>
              </View>
            ) : (
              <Text style={styles.detail}>Cet événement n’a pas encore démarré.</Text>
            )}
            {!!winners.length && (
              <View style={styles.resultCard}>
                <Text style={styles.resultTitle}>
                  {winners.length === 1 ? '🏆 Première place' : '🏆 Ex æquo en tête'}
                </Text>
                <Text style={styles.detail}>
                  {winners.map((winner) => winner.name).join(', ')} · {winners[0].score.toLocaleString('fr-FR')}{' '}
                  {challenge.unit}
                </Text>
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderSectionFooter={({ section }) => {
          if (section.key === 'activities' && (feed.hasMore || feed.error)) return <FeedMore {...feed} />;
          if (section.data.length) return null;
          return (
            <Text style={styles.empty}>
              {section.key === 'ranking' ? 'Aucune contribution.' : 'Aucune activité enregistrée.'}
            </Text>
          );
        }}
        renderItem={({ item, section }) =>
          section.key === 'ranking' ? (
            <View style={[styles.row, item.id === uid && styles.memberRowMe]}>
              <Text style={styles.rank}>#{item.rank}</Text>
              <Text style={styles.memberName}>
                {item.name}
                {item.id === uid ? ' (toi)' : ''}
              </Text>
              <Text style={styles.value}>
                {item.score.toLocaleString('fr-FR')} {challenge.unit}
              </Text>
            </View>
          ) : (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{item.userName}</Text>
                <Text style={styles.detail}>{formatDate(item.createdAt)}</Text>
              </View>
              <Text style={styles.value}>
                +{item.value} {challenge.unit}
              </Text>
            </View>
          )
        }
      />
      {periodKey && !finished && (
        <View style={styles.footer}>
          <Button
            label="Enregistrer une activité"
            onPress={() => navigation.navigate('LogActivity', { groupId, eventId, challengeId, periodKey })}
            icon="add-outline"
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  header: { gap: spacing.sm },
  challengeTitle: { ...typography.page, color: colors.text },
  timeLeft: { ...typography.detail, color: colors.primary, fontWeight: '700' },
  deadlineWarning: { color: colors.warning },
  edit: { alignSelf: 'flex-start' },
  resultCard: { ...surfaces.card, padding: spacing.md, gap: spacing.xs },
  resultTitle: { ...typography.label, color: colors.success },
  totalCard: { ...surfaces.card, padding: spacing.md, gap: spacing.sm },
  metric: { ...typography.metric, color: colors.primary },
  totalText: { ...typography.label, color: colors.text },
  sectionTitle: { ...typography.section, color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
  empty: { ...typography.detail, color: colors.muted },
  row: {
    ...surfaces.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  memberRowMe: { borderWidth: 1, borderColor: colors.primary },
  rank: { ...typography.label, color: colors.muted },
  memberName: { ...typography.label, color: colors.text, flex: 1 },
  value: { ...typography.label, color: colors.primary, flexShrink: 1 },
  label: { ...typography.label, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
  footer: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
