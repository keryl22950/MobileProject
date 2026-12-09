import { useEffect, useState } from 'react';

export function useAsyncResult(load) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) setResult({ load, attempt, data });
      },
      (error) => {
        if (active) setResult({ load, attempt, error });
      }
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);
  return {
    result: result?.load === load && result?.attempt === attempt ? result : null,
    retry: () => setAttempt((value) => value + 1),
  };
}
