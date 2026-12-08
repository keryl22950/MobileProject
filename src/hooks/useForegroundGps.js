import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { startForegroundGps } from '../services/foregroundGps';
import { startBackgroundGps } from '../services/backgroundGps';

export function useForegroundGps() {
  const session = useRef(null);
  const [trackedDistance, setTrackedDistance] = useState(0);
  const [routePoints, setRoutePoints] = useState([]);
  const [status, setStatus] = useState('idle');

  const stopTracking = useCallback(async () => {
    const active = session.current;
    session.current = null;
    setStatus('idle');
    if (!active) return null;
    const endedAt = new Date();
    const track = await active.tracker.stop();
    if (track?.points) setRoutePoints(track.points);
    const distance = track?.distance ?? active.distance;
    setTrackedDistance(distance);
    return { distance, date: active.startedAt, endedAt };
  }, []);

  useFocusEffect(
    useCallback(
      () => () => {
        if (!session.current) return;
        void stopTracking().catch(() => {});
        Alert.alert('Suivi GPS interrompu', 'La séance a été arrêtée en quittant l’écran et n’a pas été enregistrée.');
      },
      [stopTracking]
    )
  );

  async function startTracking(background = false) {
    if (session.current) return;
    setStatus('starting');
    setTrackedDistance(0);
    setRoutePoints([]);
    const next = { startedAt: new Date(), distance: 0 };
    const onError = (error) => {
      if (session.current !== next) return;
      void stopTracking();
      Alert.alert('Suivi GPS indisponible', error.message);
    };
    next.tracker = background
      ? startBackgroundGps(({ points, distance }) => {
          if (session.current !== next) return;
          next.distance = distance;
          setTrackedDistance(distance);
          setRoutePoints(points);
        }, onError)
      : startForegroundGps((distance, point) => {
          if (session.current !== next) return;
          next.distance = distance;
          setTrackedDistance(distance);
          setRoutePoints((points) => {
            const sampled = points.length >= 1600 ? points.filter((_, index) => index % 2 === 0) : points;
            return [...sampled, point];
          });
        }, onError);
    session.current = next;
    try {
      await next.tracker.ready;
      if (session.current === next) {
        next.startedAt = new Date();
        setStatus('tracking');
      }
    } catch (error) {
      onError(error);
    }
  }

  return {
    startTracking,
    stopTracking,
    trackedDistance,
    routePoints,
    isTracking: status === 'tracking',
    starting: status === 'starting',
  };
}
