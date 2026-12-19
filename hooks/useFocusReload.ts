import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';

/** Ejecuta `callback` cada vez que la pantalla obtiene foco (incluida la primera vez). */
export function useFocusReload(callback: () => void | Promise<void>): void {
  const run = useCallback(() => {
    void callback();
  }, [callback]);
  useFocusEffect(run);
}
