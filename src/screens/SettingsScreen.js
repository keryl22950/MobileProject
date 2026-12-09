import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { getMediaLibraryPermissionsAsync } from 'expo-image-picker';
import Button from '../components/Button';
import EditAvatar from '../components/EditAvatar';
import FormScreen from '../components/FormScreen';
import { useAuth } from '../context/AuthContext';
import { getHealthConnectAccess } from '../services/healthConnect';
import { pushAllowed, requestPushPermission } from '../services/pushDevices';
import {
  notificationCategories,
  saveNotificationPreference,
  subscribeToNotificationPreferences,
} from '../services/notificationPreferences';
import { colors, spacing, surfaces, switchTrackColors, typography } from '../theme';

const permissionLabel = (permission) =>
  !permission
    ? 'État indisponible'
    : permission.granted
      ? 'Autorisée'
      : permission.status === 'denied'
        ? 'Refusée'
        : 'À autoriser';

export default function SettingsScreen({ navigation }) {
  const { uid } = useAuth();
  const [settings, setSettings] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [preferencesError, setPreferencesError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      async function refresh() {
        const operations = [
          Location.getForegroundPermissionsAsync(),
          Location.getBackgroundPermissionsAsync(),
          Platform.OS === 'ios' ? getMediaLibraryPermissionsAsync() : Promise.resolve(null),
          Platform.OS === 'android' ? getHealthConnectAccess() : Promise.resolve(null),
          Notifications.getPermissionsAsync(),
        ];
        const result = await Promise.allSettled(operations);
        if (active) setSettings(result.map((entry) => (entry.status === 'fulfilled' ? entry.value : null)));
      }
      void refresh();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refresh();
      });
      return () => {
        active = false;
        listener.remove();
      };
    }, [])
  );
  useEffect(() => subscribeToNotificationPreferences(uid, setPreferences, () => setPreferencesError(true)), [uid]);

  async function askForLocation(background = false) {
    try {
      const permission = settings?.[background ? 1 : 0];
      if (!permission || permission.granted || !permission.canAskAgain) {
        await Linking.openSettings();
        return;
      }
      const result = await (background
        ? Location.requestBackgroundPermissionsAsync()
        : Location.requestForegroundPermissionsAsync());
      setSettings((current) => current.map((value, index) => (index === Number(background) ? result : value)));
    } catch (error) {
      Alert.alert('Autorisation indisponible', error.message);
    }
  }

  async function enablePush() {
    try {
      const current = settings?.[4];
      if (current && (pushAllowed(current) || !current.canAskAgain)) {
        await Linking.openSettings();
      } else {
        const next = await requestPushPermission(uid);
        setSettings((previous) => [...(previous ?? []).slice(0, 4), next]);
      }
    } catch {
      Alert.alert('Notifications indisponibles', 'L’enregistrement de cet appareil a échoué. Vérifie ta connexion.');
    }
  }

  return (
    <FormScreen contentStyle={styles.content}>
      <Button
        label="Notes de version"
        icon="document-text-outline"
        variant="secondary"
        align="start"
        onPress={() => navigation.navigate('ReleaseNotes')}
      />
      <Text style={styles.title} accessibilityRole="header">
        Autorisations
      </Text>
      <View style={styles.card}>
        <Button
          label={`Localisation · ${permissionLabel(settings?.[0])}`}
          variant="quiet"
          icon="location-outline"
          align="start"
          onPress={() => askForLocation()}
        />
        <Button
          label={`En arrière-plan · ${permissionLabel(settings?.[1])}`}
          variant="quiet"
          icon="navigate-outline"
          align="start"
          onPress={() => askForLocation(!!settings?.[0]?.granted)}
        />
        <EditAvatar uid={uid} />
        {Platform.OS === 'ios' && (
          <Button
            label={`Photothèque · ${permissionLabel(settings?.[2])}`}
            variant="quiet"
            align="start"
            onPress={Linking.openSettings}
          />
        )}
        {Platform.OS === 'android' && (
          <Button
            label={
              settings?.[3]?.hasExercise || settings?.[3]?.hasSteps
                ? 'Health Connect · Accès configuré'
                : 'Health Connect · Gérer l’accès'
            }
            variant="quiet"
            icon="watch-outline"
            align="start"
            onPress={() => navigation.navigate('ImportHealthConnect')}
          />
        )}
        <Button label="Réglages système de CoPeak" variant="secondary" onPress={Linking.openSettings} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        Notifications
      </Text>
      <View style={styles.card}>
        <Button
          label={
            settings?.[4] && pushAllowed(settings[4])
              ? 'Notifications push autorisées'
              : 'Autoriser les notifications push'
          }
          icon="notifications-outline"
          variant="secondary"
          onPress={enablePush}
        />
        {preferencesError && <Text style={styles.detail}>Préférences indisponibles.</Text>}
        {Object.entries(notificationCategories).map(([category, label]) => (
          <View style={styles.row} key={category}>
            <Text style={styles.label}>{label}</Text>
            <Switch
              accessibilityLabel={label}
              disabled={!preferences || preferencesError}
              value={preferences?.[category] !== false}
              trackColor={switchTrackColors}
              onValueChange={(enabled) =>
                saveNotificationPreference(uid, category, enabled).catch(() => {
                  Alert.alert('Préférence non enregistrée', 'Vérifie ta connexion.');
                })
              }
            />
          </View>
        ))}
      </View>
      <Text style={styles.title} accessibilityRole="header">
        Compte
      </Text>
      <Button
        label="Mon compte"
        icon="person-outline"
        variant="secondary"
        onPress={() => navigation.navigate('Account')}
      />
      <Button
        label="Supprimer mon compte"
        icon="trash-outline"
        variant="danger"
        onPress={() => navigation.navigate('DeleteAccount')}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  title: { ...typography.section, color: colors.text },
  card: { ...surfaces.card, padding: spacing.sm, gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
  },
  label: { ...typography.label, color: colors.text, flex: 1 },
  detail: { ...typography.detail, color: colors.muted },
});
