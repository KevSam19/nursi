import 'react-native-reanimated';
import 'expo-router';

import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { PulsiCelebration } from '@/components/PulsiCelebration';

export { ErrorBoundary } from 'expo-router';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const FONT_TIMEOUT_MS = 2500;
const HYDRATION_WATCHDOG_MS = 10000;

export default function RootLayout() {
  const theme = useTheme();
  const hydrated = useProfileStore((s) => s.hydrated);
  const hydrate = useProfileStore((s) => s.hydrate);
  const [fontsLoaded, fontError] = useFonts({
    Jakarta_400Regular: PlusJakartaSans_400Regular,
    Jakarta_500Medium: PlusJakartaSans_500Medium,
    Jakarta_600SemiBold: PlusJakartaSans_600SemiBold,
    Jakarta_700Bold: PlusJakartaSans_700Bold,
    Jakarta_800ExtraBold: PlusJakartaSans_800ExtraBold,
  });
  const [fontTimeout, setFontTimeout] = useState(false);
  const [hydrationStuck, setHydrationStuck] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    void hydrate();
  }, [hydrate, attempt]);

  // Si las fuentes no cargan en 2.5 s, seguimos sin ellas (fuente del sistema).
  useEffect(() => {
    if (fontsLoaded || fontError) return;
    const timer = setTimeout(() => setFontTimeout(true), FONT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [fontsLoaded, fontError]);

  // Watchdog: si la hidratación no termina en 10 s, mostramos error con reintento
  // en vez de dejar la pantalla en blanco.
  useEffect(() => {
    if (hydrated) {
      setHydrationStuck(false);
      return;
    }
    const timer = setTimeout(() => setHydrationStuck(true), HYDRATION_WATCHDOG_MS);
    return () => clearTimeout(timer);
  }, [hydrated, attempt]);

  const fontsReady = fontsLoaded || Boolean(fontError) || fontTimeout;
  const ready = fontsReady && hydrated;

  // Ocultar el splash al estar listos o al vencer cualquier timeout,
  // para que la pantalla de carga/error sea visible.
  useEffect(() => {
    if (ready || fontTimeout || hydrationStuck) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready, fontTimeout, hydrationStuck]);

  const retry = useCallback(() => {
    setHydrationStuck(false);
    setAttempt((n) => n + 1);
  }, []);

  if (!ready) {
    return (
      <View style={styles.boot}>
        <StatusBar style="light" />
        {hydrationStuck ? (
          <>
            <Text style={styles.bootTitle}>NURSI está tardando en abrir</Text>
            <Text style={styles.bootText}>
              No se pudo terminar de cargar tu espacio local. Tus datos no se borraron; intenta de nuevo.
            </Text>
            <Pressable
              onPress={retry}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryButton, pressed && styles.retryButtonPressed]}
            >
              <Text style={styles.retryLabel}>Intentar de nuevo</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color="#5EE3D6" />
            <Text style={styles.bootText}>Cargando NURSI…</Text>
          </>
        )}
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        </Stack>
        <PulsiCelebration />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: '#0B3B4A',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 32,
  },
  bootTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  bootText: {
    color: '#CDEFEA',
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    backgroundColor: '#2EC4B6',
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 13,
  },
  retryButtonPressed: {
    opacity: 0.8,
  },
  retryLabel: {
    color: '#0B3B4A',
    fontSize: 16,
    fontWeight: '700',
  },
});
