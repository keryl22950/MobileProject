import React, { useRef, useState } from 'react';
import { UNSTABLE_usePreventRemove, useNavigation } from '@react-navigation/native';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import GpsBackgroundOption from './GpsBackgroundOption';
import RouteMap from './RouteMap';
import Screen from './Screen';
import { useForegroundGps } from '../hooks/useForegroundGps';
import { useAuth } from '../context/AuthContext';
import { parseActivityValue } from '../data/presets';
import { createActivityId } from '../services/activities';
import { savePendingActivity } from '../services/pendingActivities';
import PrimaryButton from './PrimaryButton';
import { colors, spacing } from '../theme';

export default function ActivityEntry({ activity, onDone, target }) {
  const navigation = useNavigation();
  const { uid, displayName } = useAuth();
  const { isTracking, starting, trackedDistance, routePoints, startTracking, stopTracking } = useForegroundGps();
  const [background, setBackground] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedTrack, setSavedTrack] = useState(false);
  const lock = useRef(false);
  const submission = useRef(null);

  UNSTABLE_usePreventRemove(starting || isTracking, ({ data }) => {
    Alert.alert('Quitter le suivi GPS ?', 'Le suivi sera arrêté et cette séance ne sera pas enregistrée.', [
      { text: 'Continuer le suivi', style: 'cancel' },
      {
        text: 'Arrêter et quitter',
        style: 'destructive',
        onPress: () => {
          void stopTracking().catch(() => {});
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  async function record(capture) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      const track = capture ? await stopTracking() : null;
      const amount = track ? Number(track.distance.toFixed(2)) : parseActivityValue(value, activity.unit);
      if (amount <= 0) {
        Alert.alert(
          capture ? 'Distance insuffisante' : 'Valeur invalide',
          capture ? 'Tu peux saisir la distance à la main.' : `Indique une valeur positive en ${activity.unit}.`
        );
        return;
      }
      if (!submission.current) submission.current = createActivityId(uid);
      await savePendingActivity({
        uid,
        userName: displayName,
        activityId: submission.current,
        presetId: activity.id,
        label: activity.label,
        unit: activity.unit,
        icon: activity.icon,
        value: amount,
        autoAssign: !target,
        ...(target ? { targets: [target] } : {}),
        ...(track
          ? {
              date: track.date,
              endedAt: track.endedAt,
              source: 'GPS ChallengeApp',
              durationMin: Math.max(0.01, Number(((track.endedAt - track.date) / 60000).toFixed(2))),
            }
          : { source: 'Saisie manuelle' }),
      });
      if (capture) setSavedTrack(true);
      else onDone();
    } catch (error) {
      Alert.alert('Activité à enregistrer', error.message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  const manualDisabled = starting || isTracking || saving || savedTrack;
  return (
    <Screen style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>
          {activity.icon} {activity.label}
        </Text>
        {!target && (
          <Text style={styles.hint}>L’activité comptera dans ton profil et dans les challenges compatibles.</Text>
        )}
        {activity.usesGPS && (
          <View style={styles.card}>
            <Text style={styles.label}>Suivi GPS</Text>
            <GpsBackgroundOption value={background} onChange={setBackground} disabled={manualDisabled} />
            <Text style={styles.distance}>{trackedDistance.toFixed(2)} km</Text>
            {isTracking ? (
              <PrimaryButton
                accessibilityRole="button"
                style={styles.button}
                onPress={() => record(true)}
                disabled={saving}
              >
                <Text style={styles.buttonText}>Arrêter et enregistrer</Text>
              </PrimaryButton>
            ) : (
              !savedTrack && (
                <PrimaryButton
                  accessibilityRole="button"
                  style={styles.button}
                  onPress={() => startTracking(background)}
                  disabled={starting || saving}
                >
                  <Text style={styles.buttonText}>
                    {starting ? 'Démarrage…' : saving ? 'Enregistrement…' : 'Démarrer le GPS'}
                  </Text>
                </PrimaryButton>
              )
            )}
            {!starting && !isTracking && <RouteMap points={routePoints} />}
          </View>
        )}
        {savedTrack ? (
          <PrimaryButton accessibilityRole="button" style={styles.button} onPress={onDone}>
            <Text style={styles.buttonText}>Séance enregistrée · Terminer</Text>
          </PrimaryButton>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Saisie manuelle en {activity.unit}</Text>
            <TextInput
              style={styles.input}
              accessibilityLabel={`Valeur en ${activity.unit}`}
              placeholder="Ex. 10"
              placeholderTextColor={colors.muted}
              keyboardType={activity.unit === 'pas' ? 'number-pad' : 'decimal-pad'}
              editable={!manualDisabled}
              value={value}
              onChangeText={setValue}
            />
            <PrimaryButton
              accessibilityRole="button"
              style={styles.button}
              onPress={() => record(false)}
              disabled={manualDisabled}
            >
              <Text style={styles.buttonText}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Text>
            </PrimaryButton>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  hint: { color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: spacing.md, gap: spacing.sm },
  label: { color: colors.text, fontWeight: '600' },
  distance: { color: colors.text, fontSize: 30, fontWeight: '700', textAlign: 'center' },
  input: { padding: spacing.md, borderRadius: 10, backgroundColor: colors.background, color: colors.text },
  button: { padding: spacing.md, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontWeight: '700' },
});
