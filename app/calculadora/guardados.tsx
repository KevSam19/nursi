import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  clearHistory,
  deleteSavedCalculation,
  getDb,
  listHistory,
  listSavedCalculations,
  type HistoryRow,
  type SavedCalculationRow,
} from '@/database';
import { getCalculator } from '@/modules/calculators';
import { AppButton, Card, Chip, EmptyState, ErrorState, InfoNote, LoadingState, Screen, ScreenHeader, SectionTitle, Txt } from '@/components/ui';
import { formatDateTime } from '@/utils/format';
import { usePulsiStore } from '@/stores/usePulsi';
import { tapFeedback } from '@/utils/haptics';

type ToolsData = { saved: SavedCalculationRow[]; history: HistoryRow[] };

function primaryFrom(result: Record<string, unknown>): string {
  const primary = result.primary as { value?: unknown; unit?: unknown } | undefined;
  if (!primary || primary.value === undefined) return '—';
  return `${String(primary.value)}${primary.unit ? ` ${String(primary.unit)}` : ''}`;
}

function inputsSummary(inputs: Record<string, string>): string {
  return Object.entries(inputs)
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ');
}

export default function GuardadosScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async (): Promise<ToolsData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [saved, history] = await Promise.all([listSavedCalculations(db, profile.id), listHistory(db, profile.id, 20)]);
    return { saved, history };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const removeSaved = (item: SavedCalculationRow) => {
    Alert.alert('¿Eliminar cálculo guardado?', `"${item.label}" se borrará de este dispositivo. Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const profile = useProfileStore.getState().profile;
            if (!profile) return;
            setDeletingId(item.id);
            try {
              const db = await getDb();
              await deleteSavedCalculation(db, profile.id, item.id);
              void tapFeedback('light');
              await reload();
              await useProfileStore.getState().refresh();
            } catch (err) {
              usePulsiStore.getState().celebrate({
                title: 'No se pudo eliminar',
                message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
                mood: 'confundido',
              });
            } finally {
              setDeletingId(null);
            }
          })();
        },
      },
    ]);
  };

  const clearAllHistory = () => {
    Alert.alert('¿Borrar historial de cálculos?', 'Se eliminarán los últimos cálculos automáticos. Tus cálculos guardados no se modifican.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar historial',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const profile = useProfileStore.getState().profile;
            if (!profile) return;
            setClearing(true);
            try {
              const db = await getDb();
              await clearHistory(db, profile.id);
              void tapFeedback('light');
              await reload();
            } catch (err) {
              usePulsiStore.getState().celebrate({
                title: 'No se pudo borrar el historial',
                message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
                mood: 'confundido',
              });
            } finally {
              setClearing(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <Screen header={<ScreenHeader title="Mis cálculos" subtitle="Guardados e historial reciente" />}>
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}
      {loading && !data ? <LoadingState /> : null}

      {data ? (
        <>
          <InfoNote tone="info" text="Los cálculos son orientativos y educativos. No escribas nombres ni datos de pacientes reales en las etiquetas o notas." />

          <SectionTitle title="Guardados" subtitle="Cálculos que decidiste conservar" />
          {data.saved.length === 0 ? (
            <EmptyState
              icon="bookmark-outline"
              title="Aún no guardas cálculos"
              message="Abre una calculadora, obtén un resultado y pulsa 'Guardar cálculo' para conservarlo aquí."
              actionLabel="Abrir calculadoras"
              onAction={() => router.push('/(tabs)/herramientas')}
            />
          ) : (
            data.saved.map((item) => {
              const def = getCalculator(item.calculator_slug);
              return (
                <Card key={item.id} style={{ gap: theme.space.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.sm }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt variant="subheading" weight="bold">
                        {item.label}
                      </Txt>
                      <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                        {def?.name ?? item.calculator_slug} · {formatDateTime(item.created_at)}
                      </Txt>
                    </View>
                    <Txt variant="heading" weight="extrabold" color="primary">
                      {primaryFrom(item.result)}
                    </Txt>
                  </View>
                  <Txt variant="small" color="textMuted">
                    Datos: {inputsSummary(item.inputs) || '—'}
                  </Txt>
                  {item.note ? (
                    <View style={{ backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radius.sm, padding: theme.space.sm }}>
                      <Txt variant="small" color="text">
                        {item.note}
                      </Txt>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: theme.space.xs, flexWrap: 'wrap' }}>
                    <AppButton
                      label="Abrir calculadora"
                      icon="calculator-outline"
                      size="sm"
                      variant="secondary"
                      onPress={() => router.push({ pathname: '/calculadora/[slug]', params: { slug: item.calculator_slug } })}
                    />
                    <AppButton
                      label={deletingId === item.id ? 'Eliminando…' : 'Eliminar'}
                      icon="trash-outline"
                      size="sm"
                      variant="soft"
                      disabled={deletingId === item.id}
                      onPress={() => removeSaved(item)}
                    />
                  </View>
                </Card>
              );
            })
          )}

          <SectionTitle title="Historial reciente" subtitle="Últimos cálculos automáticos (máx. 40)" />
          {data.history.length === 0 ? (
            <Card tone="alt">
              <Txt variant="small" color="textMuted">
                Todavía no hay cálculos en el historial. Cada vez que pulses "Calcular" se registrará aquí localmente.
              </Txt>
            </Card>
          ) : (
            <>
              {data.history.map((item) => {
                const def = getCalculator(item.calculator_slug);
                return (
                  <Card key={item.id} style={{ gap: 4 }} padding="sm">
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                      <Ionicons name="time-outline" size={18} color={theme.colors.textMuted} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Txt variant="small" weight="semibold" numberOfLines={1}>
                          {def?.name ?? item.calculator_slug}
                        </Txt>
                        <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                          {formatDateTime(item.created_at)} · {inputsSummary(item.inputs)}
                        </Txt>
                      </View>
                      <Chip label={primaryFrom(item.result)} tone="primary" />
                    </View>
                  </Card>
                );
              })}
              <AppButton label="Borrar historial" icon="trash-outline" variant="ghost" onPress={clearAllHistory} loading={clearing} />
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}
