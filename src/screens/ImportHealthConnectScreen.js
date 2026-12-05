import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, FlatList, Pressable, ActivityIndicator, Alert } from 'react-native';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { ensureHealthConnectReady, readRecentSessions } from '../services/healthConnect';
import { findChallengesForSession } from '../services/quickLog';
import { savePendingActivity } from '../services/pendingActivities';
import { getImportedExternalIds } from '../services/users';
import { getPreset, parseActivityValue, suggestedHealthValue } from '../data/presets';
import Screen from '../components/Screen';

const distanceLabels = {
  records: 'Distance détectée',
  laps: 'Distance calculée à partir des tours',
  aggregate: 'Distance estimée par Health Connect',
};

async function loadImportHistory(uid, options) {
  const history = await readRecentSessions(options);
  if (history.sessions.length === 0) return { ...history, empty: true };
  const imported = await getImportedExternalIds(uid);
  return {
    ...history,
    empty: false,
    sessions: history.sessions.filter((session) => !session.recordIds.some((id) => imported.has(`hc_${id}`))),
  };
}

export default function ImportHealthConnectScreen() {
  const { uid, displayName } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState(null);
  const [importingId, setImportingId] = useState(null);
  const [manual, setManual] = useState({});
  const [hasDistance, setHasDistance] = useState(true);
  const [days, setDays] = useState(7);
  const [expanding, setExpanding] = useState(false);
  const importLock = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const ready = await ensureHealthConnectReady();
        setHasDistance(ready.hasDistance);
        setHistory(await loadImportHistory(uid, ready));
      } catch (err) {
        setError(err?.message || 'Impossible de charger les séances Health Connect.');
      } finally {
        setLoading(false);
      }
    })();
  }, [uid]);

  async function expandHistory() {
    if (expanding || importingId) return;
    setExpanding(true);
    try {
      setHistory(await loadImportHistory(uid, { days: 30, hasDistance }));
      setDays(30);
    } catch (err) {
      Alert.alert('Impossible de charger les séances', err.message);
    } finally {
      setExpanding(false);
    }
  }

  async function handleImport(session, preset, value) {
    if (importLock.current || importingId || expanding || value <= 0) return;

    setImportingId(session.id);
    try {
      const { matches, skipped } = await findChallengesForSession({ uid, presetId: preset.id, at: session.startTime });

      const parts = [];
      if (matches.length > 0) {
        parts.push(
          'Comptera pour :\n' + matches.map((m) => `• ${m.groupName} → ${m.eventName} (${m.challengeLabel})`).join('\n')
        );
      }
      if (skipped.length > 0) {
        parts.push('Ne comptera pas :\n' + skipped.map((s) => `• ${s.label} : ${s.reason}`).join('\n'));
      }
      if (parts.length === 0) parts.push("Tu n'es dans aucun groupe pour l'instant.");

      Alert.alert(
        `Importer ${value} ${preset.unit} ?`,
        parts.join('\n\n') + '\n\nDans tous les cas, la séance est ajoutée à ton profil.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Importer', onPress: () => confirmImport(session, preset, value, matches) },
        ]
      );
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally {
      setImportingId(null);
    }
  }

  async function confirmImport(session, preset, value, matches) {
    if (importLock.current) return;
    importLock.current = true;
    setImportingId(session.id);
    try {
      await savePendingActivity({
        userName: displayName,
        activityId: `hc_${session.id}`,
        targets: matches,
        uid,
        presetId: preset.id,
        label: preset.label,
        icon: preset.icon,
        unit: preset.unit,
        value,
        date: session.startTime,
        externalId: `hc_${session.id}`,
        externalIds: session.recordIds.map((id) => `hc_${id}`),
        source: session.sourceLabel,
        durationMin: session.durationMin,
      });
      setHistory((previous) => ({
        ...previous,
        sessions: previous.sessions.filter((item) => item.id !== session.id),
      }));
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally {
      importLock.current = false;
      setImportingId(null);
    }
  }

  if (loading) {
    return (
      <Screen style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen style={[styles.container, { justifyContent: 'center' }]}>
        <Text style={styles.empty}>{error}</Text>
      </Screen>
    );
  }

  const emptyMessage = history.incomplete
    ? 'Aucune nouvelle séance lisible sur cette période.'
    : history.empty
      ? `Aucune séance compatible trouvée dans Health Connect sur les ${days} derniers jours.`
      : 'Toutes les séances trouvées ont déjà été importées.';
  return (
    <Screen style={styles.container}>
      <Text style={styles.title}>Séances des {days} derniers jours</Text>
      <Text style={styles.hint}>
        Elles viennent de Health Connect : active la synchronisation dans l'appli de ta montre (Garmin Connect, Samsung
        Health…) si ta séance n'apparaît pas.
      </Text>
      {days === 7 && (
        <Pressable accessibilityRole="button" onPress={expandHistory} disabled={expanding || !!importingId}>
          <Text style={[styles.action, { marginBottom: spacing.md }]}>
            {expanding ? 'Chargement…' : 'Voir jusqu’à 30 jours'}
          </Text>
        </Pressable>
      )}
      {!hasDistance && (
        <Text style={styles.warning}>
          L’accès aux relevés de distance est désactivé. Tu peux l’autoriser dans les réglages Health Connect de
          ChallengeApp ou compléter les distances manquantes à la main.
        </Text>
      )}
      {history.incomplete && (
        <Text style={styles.warning}>
          Certaines données Health Connect contiennent des horaires invalides. Mets Health Connect à jour ou vérifie les
          séances dans l’application de ta montre. Tu peux aussi enregistrer l’activité manuellement.
        </Text>
      )}
      {history.distancesUnavailable && (
        <Text style={styles.warning}>
          Health Connect n’a pas pu lire certaines distances. Tu peux les saisir manuellement.
        </Text>
      )}
      <FlatList
        data={history.sessions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: spacing.sm }}
        ListEmptyComponent={<Text style={styles.empty}>{emptyMessage}</Text>}
        renderItem={({ item }) => {
          const preset = getPreset(item.presetId);
          if (!preset) return null;
          const suggested = suggestedHealthValue(item, preset);
          const text = manual[item.id] ?? (suggested > 0 ? String(suggested).replace('.', ',') : '');
          const value = Number(parseActivityValue(text, preset.unit).toFixed(2));
          const canImport = !expanding && !importingId && value > 0;
          return (
            <View style={styles.row}>
              <Text style={styles.icon}>{preset.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>
                  {preset.label} · {item.sourceLabel}
                </Text>
                <Text style={styles.sub}>
                  {item.startTime.toLocaleDateString('fr-FR')}{' '}
                  {item.startTime.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  {' · '}
                  {item.durationMin} min
                  {' · '}
                  {preset.unit === 'km'
                    ? distanceLabels[item.distanceMethod] || 'Distance non transmise'
                    : 'Durée détectée'}
                </Text>
                <TextInput
                  accessibilityLabel={`Valeur en ${preset.unit}`}
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder={`Valeur en ${preset.unit}`}
                  placeholderTextColor={colors.muted}
                  value={text}
                  editable={!importingId && !expanding}
                  onChangeText={(t) => setManual((prev) => ({ ...prev, [item.id]: t }))}
                />
              </View>
              {importingId === item.id ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Pressable onPress={() => handleImport(item, preset, value)} disabled={!canImport}>
                  <Text style={[styles.action, !canImport && { opacity: 0.4 }]}>Importer</Text>
                </Pressable>
              )}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 12, marginTop: 4, marginBottom: spacing.md, lineHeight: 17 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: { fontSize: 26 },
  label: { color: colors.text, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  action: { color: colors.primary, fontWeight: '700' },
  input: {
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  warning: { color: colors.danger, fontSize: 12, marginBottom: spacing.md, lineHeight: 17 },
});
