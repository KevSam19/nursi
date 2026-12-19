import React from 'react';
import { Redirect } from 'expo-router';
import { useProfileStore } from '@/stores/useProfile';
import { AppButton, Screen, Txt } from '@/components/ui';
import { PulsI } from '@/components/PulsI';

/**
 * Compuerta de entrada: sin perfil local → onboarding; con perfil → inicio.
 * La hidratación (base cifrada, migraciones, seed) ocurre en el layout raíz.
 */
export default function Index() {
  const profile = useProfileStore((s) => s.profile);
  const error = useProfileStore((s) => s.error);
  const hydrate = useProfileStore((s) => s.hydrate);

  if (error) {
    return (
      <Screen scroll={false} contentStyle={{ justifyContent: 'center', gap: 16 }}>
        <PulsI mood="confundido" size={150} />
        <Txt variant="heading" weight="bold" align="center">
          No se pudo abrir tu espacio
        </Txt>
        <Txt variant="body" color="textMuted" align="center">
          {error}
        </Txt>
        <AppButton label="Intentar de nuevo" onPress={() => void hydrate()} fullWidth icon="refresh-outline" />
      </Screen>
    );
  }

  if (!profile) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)/inicio" />;
}
