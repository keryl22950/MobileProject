import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { subscribeToMyGroups } from '../services/groups';

const empty = [];

export function useMyGroups() {
  const { uid } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!uid) return;
    return subscribeToMyGroups(
      uid,
      (groups) => setResult({ uid, attempt, groups, error: false }),
      () =>
        setResult((previous) => ({
          uid,
          attempt,
          groups: previous?.uid === uid ? previous.groups : empty,
          error: true,
        }))
    );
  }, [uid, attempt]);

  const current = result?.uid === uid ? result : null;
  return {
    groups: current?.groups ?? empty,
    loading: current?.attempt !== attempt,
    error: current?.attempt === attempt && current.error,
    retry: () => setAttempt((value) => value + 1),
  };
}
