import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { colors, deadlineWarningMs, spacing } from '../theme';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../context/AuthContext';
import { subscribeToChallenge, subscribeToProgress, getChallengeActivityFeed } from '../services/challenges';
import { usePagedFeed } from '../hooks/usePagedFeed';
import FeedMore from '../components/FeedMore';
import { subscribeToMembers } from '../services/groups';
import { getCurrentPeriod, subscribeToEvent } from '../services/events';
import { getEffectiveTarget } from '../services/dynamicTargets';
import Screen from '../components/Screen';
import { rankProgress } from '../utils/challengeRanking';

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
    getEffectiveTarget({ groupId, eventId, event, challenge, periodKey })
      .then((t) => {
        if (!cancelled) setTarget(t);
      })
      .catch(() => {
        if (!cancelled) setTarget(challenge.target);
      });
    return () => {
      cancelled = true;
    };
    // Dépendances volontairement réduites : on ne relance le calcul que si l'objectif de base,
    // le mode dynamique, le pas d'ajustement ou la période changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge?.target, event?.dynamicTarget, event?.adaptStep, periodKey]);

  if (!challenge) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const me = members.find((m) => m.id === uid);
  const isAdmin = me?.role === 'creator' || me?.role === 'admin';
  const effectiveTarget = target ?? challenge.target;
  const sorted = rankProgress(progress);
  const total = sorted.reduce((acc, row) => acc + row.value, 0);
  const pct = effectiveTarget ? Math.min(100, Math.round((total / effectiveTarget) * 100)) : 0;
  const remaining = Math.max(0, effectiveTarget - total);
  const goalReached = effectiveTarget > 0 && total >= effectiveTarget;
  const winners = finished ? sorted.filter((row) => row.rank === 1 && row.score > 0) : [];

  return (
    <Screen style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.challengeTitle}>
          {challenge.icon} {challenge.label}
        </Text>
        {!finished && periodKey && (
          <Text style={[styles.timeLeft, deadline - now <= deadlineWarningMs && styles.deadlineWarning]}>
            ⏳ {formatTimeLeft(deadline, now)}
          </Text>
        )}
        {event?.dynamicTarget && <Text style={styles.timeLeft}>🎯 Objectif dynamique</Text>}
      </View>

      {!readOnly && isAdmin && (
        <View style={styles.adminRow}>
          <Pressable
            style={styles.smallButton}
            onPress={() => navigation.navigate('CreateChallenge', { groupId, eventId, challengeId })}
          >
            <Text style={styles.buttonText}>✏️ Modifier</Text>
          </Pressable>
        </View>
      )}

      {periodKey && (
        <View style={styles.totalCard}>
          <View style={styles.totalBarBg}>
            <View
              style={[
                styles.totalBarFill,
                { width: `${pct}%`, backgroundColor: goalReached ? colors.success : colors.primary },
              ]}
            />
          </View>
          <Text style={styles.totalText}>
            {total.toFixed(1)} / {effectiveTarget} {challenge.unit} — reste {remaining.toFixed(1)} {challenge.unit}
          </Text>
        </View>
      )}

      {winners.length > 0 && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>{winners.length === 1 ? '🏆 Première place' : '🏆 Ex æquo en tête'}</Text>
          <Text style={styles.resultText}>
            {winners.map((winner) => winner.name).join(', ')} · {winners[0].score.toLocaleString('fr-FR')}{' '}
            {challenge.unit}
          </Text>
        </View>
      )}

      {!periodKey ? (
        <Text style={styles.empty}>Cet événement n'a pas encore démarré — reviens une fois qu'il aura débuté !</Text>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Contributions{finished ? ' (historique)' : ''}</Text>
          <FlatList
            data={sorted}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ gap: spacing.sm }}
            ListEmptyComponent={<Text style={styles.empty}>Personne n'a encore enregistré d'activité.</Text>}
            renderItem={({ item }) => {
              const isMe = item.id === uid;
              return (
                <View style={[styles.memberRow, isMe && styles.memberRowMe]}>
                  <Text style={styles.rank}>#{item.rank}</Text>
                  <Text style={styles.memberName}>
                    {item.name}
                    {isMe ? ' (toi)' : ''}
                  </Text>
                  <Text style={styles.memberValue}>
                    {item.score.toLocaleString('fr-FR')} {challenge.unit}
                  </Text>
                </View>
              );
            }}
          />

          <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Activités récentes</Text>
          <FlatList
            data={feed.items}
            keyExtractor={(item) => item.id}
            ListFooterComponent={<FeedMore {...feed} />}
            ListEmptyComponent={<Text style={styles.empty}>Aucune activité enregistrée.</Text>}
            renderItem={({ item: a }) => (
              <View key={a.id} style={styles.activityRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityName}>{a.userName}</Text>
                  <Text style={styles.activityDate}>{formatDate(a.createdAt)}</Text>
                </View>
                <Text style={styles.activityValue}>
                  +{a.value} {challenge.unit}
                </Text>
              </View>
            )}
          />

          {!finished && (
            <PrimaryButton
              style={styles.button}
              onPress={() => navigation.navigate('LogActivity', { groupId, eventId, challengeId, periodKey })}
            >
              <Text style={[styles.buttonText, styles.primaryLabel]}>+ Enregistrer une activité</Text>
            </PrimaryButton>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  header: { marginBottom: spacing.sm },
  challengeTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  timeLeft: { color: colors.primary, fontSize: 13, fontWeight: '600', marginTop: 4 },
  deadlineWarning: { color: colors.warning },
  resultCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  resultTitle: { color: colors.primary, fontWeight: '700' },
  resultText: { color: colors.text, marginTop: spacing.sm },
  adminRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  smallButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  totalCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  totalBarBg: {
    height: 10,
    backgroundColor: colors.border,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  totalBarFill: { height: 10, borderRadius: 5 },
  totalText: { color: colors.text, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  sectionTitle: { color: colors.muted, fontSize: 13, marginBottom: spacing.sm, textTransform: 'uppercase' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  memberRowMe: { borderColor: colors.primary },
  rank: { color: colors.muted, width: 28, fontWeight: '700' },
  memberName: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1 },
  memberValue: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  activityName: { color: colors.text, fontSize: 13, fontWeight: '600' },
  activityDate: { color: colors.muted, fontSize: 11, marginTop: 2 },
  activityValue: { color: colors.primary, fontWeight: '700' },
  button: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  buttonText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  primaryLabel: { color: colors.onPrimary },
});
