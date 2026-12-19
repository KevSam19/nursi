import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { calculatorsByCategory } from '@/modules/calculators';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import { getDb, listHistory, listSavedCalculations } from '@/database';
import { Card, Chip, ErrorState, IconBadge, LoadingState, Screen, SectionTitle, Txt, type IoniconName } from '@/components/ui';

type ToolsData = { saved: number; history: number };

export default function HerramientasScreen() {
  const theme = useTheme();
  const router = useRouter();
  const categories = calculatorsByCategory();

  const load = useCallback(async (): Promise<ToolsData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [saved, history] = await Promise.all([listSavedCalculations(db, profile.id), listHistory(db, profile.id, 40)]);
    return { saved: saved.length, history: history.length };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <Txt variant="title">Herramientas</Txt>
        <Txt variant="small" color="textMuted">
          Calculadoras clínicas con fórmula, procedimiento y notas de seguridad.
        </Txt>
      </View>

      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      <Card onPress={() => router.push('/calculadora/guardados')} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
        <IconBadge icon="bookmark-outline" size={46} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="subheading" weight="bold">
            Mis cálculos guardados
          </Txt>
          <Txt variant="small" color="textMuted">
            {loading && !data ? 'Cargando…' : `${data?.saved ?? 0} guardados · ${data?.history ?? 0} en el historial reciente`}
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
      </Card>

      {loading && !data ? <LoadingState /> : null}

      {categories.map((category) => (
        <View key={category.key} style={{ gap: theme.space.sm }}>
          <SectionTitle title={category.title} subtitle={category.description} />
          {category.items.map((calc) => (
            <Card
              key={calc.slug}
              onPress={() => router.push({ pathname: '/calculadora/[slug]', params: { slug: calc.slug } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}
              padding="sm"
            >
              <IconBadge icon={calc.icon as IoniconName} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="subheading" weight="bold">
                  {calc.name}
                </Txt>
                <Txt variant="small" color="textMuted" numberOfLines={2}>
                  {calc.short}
                </Txt>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
            </Card>
          ))}
        </View>
      ))}

      <Card tone="alt" style={{ gap: theme.space.xs }}>
        <Chip icon="calculator-outline" label="13 calculadoras" tone="primary" />
        <Txt variant="small" color="textMuted">
          Los resultados son orientativos y educativos: verifica siempre unidades, indicación y protocolos de tu institución antes de administrar medicamentos o líquidos.
        </Txt>
      </Card>
    </Screen>
  );
}
