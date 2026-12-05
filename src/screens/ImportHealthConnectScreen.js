import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet, FlatList, Pressable, ActivityIndicator, Alert, Switch } from 'react-native';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { ensureHealthConnectReady, readRecentSessions } from '../services/healthConnect';
import {
  healthAutoSyncEnabledAt,
  newHealthSessions,
  saveHealthSession,
  setHealthAutoSyncEnabled,
  syncHealthActivities,
} from '../services/healthAutoSync';
import { getImportedExternalIds, getRecentProfileActivities } from '../services/users';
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
  const [imported, recorded] = await Promise.all([
    getImportedExternalIds(uid),
    getRecentProfileActivities(uid, new Date(Date.now() - ((options.days ?? 7) + 1) * 86_400_000)),
  ]);
  return {
    ...history,
    empty: false,
    sessions: newHealthSessions(history.sessions, recorded).filter(
      (session) => !session.recordIds.some((id) => imported.has(`hc_${id}`))
    ),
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
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const importLock = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const ready = await ensureHealthConnectReady();
        setAutoEnabled(Boolean(await healthAutoSyncEnabledAt(uid)));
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

  async function toggleSync(enabled) {
    try {
      await setHealthAutoSyncEnabled(uid, enabled);
      setAutoEnabled(enabled);
    } catch (err) {
      Alert.alert('Synchronisation indisponible', err.message);
    }
  }

  async function syncNow() {
    if (syncing || importingId || expanding) return;
    setSyncing(true);
    try {
      await syncHealthActivities(uid, displayName);
      setHistory(await loadImportHistory(uid, { days, hasDistance }));
    } catch (err) {
      Alert.alert('Synchronisation indisponible', err.message);
    } finally {
      setSyncing(false);
    }
  }

  async function handleImport(session, value) {
    if (importLock.current || importingId || expanding || value <= 0) return;
    importLock.current = true;
    setImportingId(session.id);
    try {
      await saveHealthSession({ uid, userName: displayName, session, value });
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
      <View style={styles.syncRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Synchronisation automatique</Text>
          <Text style={styles.sub}>
            Ajoute les nouvelles séances à ton profil et aux challenges compatibles à l’ouverture.
          </Text>
        </View>
        <Switch accessibilityLabel="Synchronisation automatique" value={autoEnabled} onValueChange={toggleSync} />
      </View>
      {autoEnabled && (
        <Pressable accessibilityRole="button" onPress={syncNow} disabled={syncing || expanding || !!importingId}>
          <Text style={[styles.action, { marginBottom: spacing.sm }]}>
            {syncing ? 'Synchronisation…' : 'Synchroniser maintenant'}
          </Text>
        </Pressable>
      )}
      {days === 7 && (
        <Pressable accessibilityRole="button" onPress={expandHistory} disabled={expanding || syncing || !!importingId}>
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
          const canImport = !expanding && !syncing && !importingId && value > 0;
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
                  editable={!importingId && !expanding && !syncing}
                  onChangeText={(t) => setManual((prev) => ({ ...prev, [item.id]: t }))}
                />
              </View>
              {importingId === item.id ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Pressable onPress={() => handleImport(item, value)} disabled={!canImport}>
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
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 10,
  },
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
