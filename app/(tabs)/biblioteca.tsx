import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  getDb,
  listDiseases,
  listFavorites,
  listMedications,
  listProcedures,
  listScales,
  type DiseaseSummary,
  type MedicationSummary,
  type ProcedureSummary,
  type ScaleSummary,
} from '@/database';
import { Card, ErrorState, IconBadge, LoadingState, Screen, Txt, type IoniconName } from '@/components/ui';

type LibData = {
  meds: MedicationSummary[];
  diseases: DiseaseSummary[];
  procedures: ProcedureSummary[];
  scales: ScaleSummary[];
  favCount: number;
};

export default function BibliotecaScreen() {
  const theme = useTheme();
  const router = useRouter();

  const load = useCallback(async (): Promise<LibData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [meds, diseases, procedures, scales, favorites] = await Promise.all([
      listMedications(db),
      listDiseases(db),
      listProcedures(db),
      listScales(db),
      listFavorites(db, profile.id),
    ]);
    return { meds, diseases, procedures, scales, favCount: favorites.length };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const categories: Array<{ key: string; title: string; description: string; icon: IoniconName; count: number; preview: string; color: string }> = data
    ? [
        {
          key: 'medicamento',
          title: 'Medicamentos',
          description: 'Fichas con indicaciones, cuidados de enfermería y contraindicaciones.',
          icon: 'medkit-outline',
          count: data.meds.length,
          preview: data.meds.slice(0, 3).map((m) => m.generic_name).join(' · '),
          color: theme.colors.primary,
        },
        {
          key: 'enfermedad',
          title: 'Enfermedades y condiciones',
          description: 'Definición, valoración, cuidados y cuándo referir.',
          icon: 'pulse-outline',
          count: data.diseases.length,
          preview: data.diseases.slice(0, 3).map((d) => d.name).join(' · '),
          color: theme.colors.danger,
        },
        {
          key: 'procedimiento',
          title: 'Procedimientos y técnicas',
          description: 'Objetivo, material, preparación, pasos y cuidados posteriores.',
          icon: 'hand-left-outline',
          count: data.procedures.length,
          preview: data.procedures.slice(0, 3).map((p) => p.name).join(' · '),
          color: theme.colors.success,
        },
        {
          key: 'escala',
          title: 'Escalas clínicas',
          description: 'Glasgow, Braden, APGAR y EVA con su interpretación.',
          icon: 'stats-chart-outline',
          count: data.scales.length,
          preview: data.scales.slice(0, 3).map((s) => s.name).join(' · '),
          color: theme.colors.gold,
        },
      ]
    : [];

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <Txt variant="title">Biblioteca clínica</Txt>
        <Txt variant="small" color="textMuted">
          Fichas educativas con referencias y fecha de revisión.
        </Txt>
      </View>

      <Card onPress={() => router.push('/buscar')} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }} padding="sm">
        <Ionicons name="search-outline" size={20} color={theme.colors.textMuted} />
        <Txt variant="body" color="textMuted" style={{ flex: 1 }}>
          Buscar en toda la app…
        </Txt>
      </Card>

      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}
      {loading && !data ? <LoadingState /> : null}

      {data ? (
        <>
          {categories.map((cat) => (
            <Card
              key={cat.key}
              onPress={() => router.push({ pathname: '/biblioteca/[tipo]', params: { tipo: cat.key } })}
              style={{ gap: theme.space.sm }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                <IconBadge icon={cat.icon} size={46} color={cat.color} bg={`${cat.color}1F`} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="subheading" weight="bold">
                    {cat.title}
                  </Txt>
                  <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                    {cat.count} {cat.count === 1 ? 'ficha' : 'fichas'}
                  </Txt>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
              </View>
              <Txt variant="small" color="textMuted">
                {cat.description}
              </Txt>
              <Txt variant="small" color="textMuted" style={{ fontStyle: 'italic' }}>
                {cat.preview}…
              </Txt>
            </Card>
          ))}

          <Card onPress={() => router.push('/favoritos')} tone="alt" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
            <IconBadge icon="star-outline" size={42} color={theme.colors.gold} bg={theme.colors.warningSoft} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="subheading" weight="bold">
                Mis favoritos
              </Txt>
              <Txt variant="small" color="textMuted">
                {data.favCount > 0 ? `${data.favCount} guardados` : 'Guarda fichas, lecciones y apuntes para volver rápido.'}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
