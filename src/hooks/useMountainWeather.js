import { useEffect, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { getMountainWeather, weatherRefreshMs } from '../services/mountainWeather';

const preferenceKey = 'mountain-local-weather';

export function useMountainWeather() {
  const focused = useIsFocused();
  const [enabled, setEnabled] = useState(null);
  const [code, setCode] = useState(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(preferenceKey).then(
      (value) => {
        if (active) setEnabled(value === 'true');
      },
      () => {
        if (active) setEnabled(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || !focused) return;
    let request;
    let timeout;
    let timer;

    function stop() {
      clearTimeout(timer);
      clearTimeout(timeout);
      request?.abort();
      request = null;
    }

    async function refresh() {
      if (request) return;
      const current = new AbortController();
      request = current;
      const finish = (weatherCode) => {
        if (request !== current) return;
        clearTimeout(timeout);
        request = null;
        setCode(weatherCode);
        timer = setTimeout(refresh, weatherRefreshMs);
      };
      timeout = setTimeout(() => {
        current.abort();
        finish(null);
      }, 12000);
      try {
        finish(await getMountainWeather(current.signal));
      } catch {
        finish(null);
      }
    }

    if (AppState.currentState === 'active' || AppState.currentState === null) refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      stop();
      if (state === 'active') refresh();
    });
    return () => {
      subscription.remove();
      stop();
    };
  }, [enabled, focused]);

  async function enable() {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Position indisponible',
          'Tu peux autoriser la localisation pour CoPeak dans les réglages du téléphone.'
        );
        return;
      }
      await AsyncStorage.setItem(preferenceKey, 'true');
      setEnabled(true);
    } catch {
      Alert.alert('Météo indisponible', 'Réessaie plus tard.');
    }
  }

  async function disable() {
    try {
      await AsyncStorage.removeItem(preferenceKey);
      setEnabled(false);
      setCode(null);
    } catch {
      Alert.alert('Réglage indisponible', 'Réessaie plus tard.');
    }
  }

  function showSettings() {
    if (enabled === null) return;
    if (enabled) {
      const description = code === null
        ? 'Le fond suit l’heure locale en attendant les données d’Open-Meteo.'
        : 'Données météo fournies par Open-Meteo.';
      Alert.alert('Météo locale', description, [
        { text: 'Désactiver', onPress: disable },
        { text: 'Open-Meteo', onPress: () => Linking.openURL('https://open-meteo.com/').catch(() => {}) },
        { text: 'Fermer', style: 'cancel' },
      ]);
    } else {
      Alert.alert(
        'Activer la météo locale ?',
        'CoPeak transmet ta zone approximative à Open-Meteo pour choisir le fond de la carte.',
        [
          { text: 'Plus tard', style: 'cancel' },
          { text: 'Activer', onPress: enable },
        ]
      );
    }
  }

  return { code: enabled ? code : null, enabled, showSettings };
}
