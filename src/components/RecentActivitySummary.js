import React, { useCallback, useRef, useState } from 'react';
import { AppState, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { getLatestSavedActivity } from '../services/activities';
import { retryAutomaticActivities } from '../services/pendingActivities';
import { syncHealthActivities } from '../services/healthAutoSync';
import Button from './Button';
import { colors, spacing } from '../theme';

const formatted = (value) => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export default function RecentActivitySummary({ uid, userName }) {
  const reduced = useReducedMotion();
  const [activity, setActivity] = useState(null);
  const seen = useRef(0);
  const storageKey = `last-activity-summary:${encodeURIComponent(uid)}`;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let running = false;
      async function refresh() {
        if (running) return;
        running = true;
        try {
          await retryAutomaticActivities(uid).catch(() => {});
          await syncHealthActivities(uid, userName).catch(() => {});
          const [latest, previous] = await Promise.all([
            getLatestSavedActivity(uid),
            AsyncStorage.getItem(storageKey).catch(() => null),
          ]);
          if (active && latest?.savedAt?.toMillis() > Math.max(seen.current, Number(previous) || 0))
            setActivity(latest);
        } catch {
          // Hors ligne, la prochaine ouverture relancera la lecture.
        } finally {
          running = false;
        }
      }
      void refresh();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refresh();
      });
      return () => {
        active = false;
        subscription.remove();
        setActivity(null);
      };
    }, [storageKey, uid, userName])
  );

  function dismiss() {
    seen.current = activity.savedAt.toMillis();
    void AsyncStorage.setItem(storageKey, String(seen.current)).catch(() => {});
    setActivity(null);
  }

  if (!activity) return null;
  const { createdAt, durationMin, icon, label, source, targets = [], unit, value } = activity;
  const date = createdAt?.toDate?.() ?? new Date(createdAt);
  return (
    <Modal transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.feedback}>
            <Ionicons name="checkmark-circle-outline" color={colors.success} size={22} />
            <Text accessibilityRole="header" style={styles.status}>
              Activité enregistrée
            </Text>
          </View>
          <Text style={styles.title}>
            {icon} {label}
          </Text>
          <Text style={styles.value}>
            {formatted(value)} {unit}
          </Text>
          <Text style={styles.details}>{date.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</Text>
          {durationMin > 0 && unit !== 'min' && (
            <Text style={styles.details}>Durée · {formatted(durationMin)} min</Text>
          )}
          {source && <Text style={styles.details}>Source · {source}</Text>}
          <Text style={styles.contributions}>
            {targets.length
              ? `${targets.length} challenge${targets.length > 1 ? 's' : ''} alimenté${targets.length > 1 ? 's' : ''}`
              : 'Ajoutée à ton profil'}
          </Text>
          {targets.some((target) => target.challengeLabel) && (
            <ScrollView style={styles.targets}>
              {targets
                .filter((target) => target.challengeLabel)
                .map((target) => (
                  <Text key={`${target.groupId}/${target.eventId}/${target.challengeId}`} style={styles.details}>
                    {[target.groupName, target.eventName, target.challengeLabel].filter(Boolean).join(' · ')}
                  </Text>
                ))}
            </ScrollView>
          )}
          <Button label="Fermer" onPress={dismiss} style={{ marginTop: spacing.sm }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  feedback: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  overlay: { flex: 1, backgroundColor: `${colors.background}CC`, justifyContent: 'center', padding: spacing.lg },
  card: { backgroundColor: colors.card, maxHeight: '85%', padding: spacing.lg, borderRadius: 18, gap: spacing.sm },
  status: { color: colors.success, fontWeight: '700', flexShrink: 1 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  value: { color: colors.text, fontSize: 32, fontWeight: '800' },
  details: { color: colors.muted },
  contributions: { color: colors.text, fontWeight: '600', marginTop: spacing.sm },
  targets: { maxHeight: 140 },
});
