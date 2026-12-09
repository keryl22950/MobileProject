import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { subscribeToProfileActivityRange } from '../services/users';
import { activityChartWindow } from '../utils/activityTrends';

function today() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return +date;
}

export function useActivityTrends(uid, days) {
  const [day, setDay] = useState(today);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const window = useMemo(() => activityChartWindow(day, days), [day, days]);
  const request = useMemo(() => ({ uid, window, attempt }), [uid, window, attempt]);

  useFocusEffect(
    useCallback(() => {
      let timer;
      function refresh() {
        clearTimeout(timer);
        const current = today();
        setDay(current);
        const next = new Date(current);
        next.setDate(next.getDate() + 1);
        next.setHours(0, 0, 0, 0);
        timer = setTimeout(refresh, +next - Date.now());
      }
      refresh();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      return () => {
        clearTimeout(timer);
        listener.remove();
      };
    }, [])
  );

  useEffect(() => {
    const { queryStart, queryEnd } = request.window;
    return subscribeToProfileActivityRange(
      request.uid,
      queryStart,
      queryEnd,
      (items) => setResult({ request, items }),
      () => setResult({ request, error: true })
    );
  }, [request]);

  return {
    window,
    result: result?.request === request ? result : null,
    retry: () => setAttempt((value) => value + 1),
  };
}
