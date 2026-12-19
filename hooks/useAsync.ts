import { useCallback, useEffect, useRef, useState } from 'react';

export type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: (updater: T | ((prev: T | null) => T | null)) => void;
};

/**
 * Carga datos asíncronos con limpieza: ignora respuestas de una carga anterior
 * (por ejemplo si la pantalla se enfoca de nuevo o el usuario sale de ella).
 */
export function useAsync<T>(loader: () => Promise<T>, deps: ReadonlyArray<unknown>): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const run = useCallback(async () => {
    const current = generation.current + 1;
    generation.current = current;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (generation.current === current) setData(result);
    } catch (err) {
      if (generation.current === current) setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      if (generation.current === current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void run();
    return () => {
      generation.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, reload: run, setData: setData as AsyncState<T>['setData'] };
}
