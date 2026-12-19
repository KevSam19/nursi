import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useAsync } from '@/hooks/useAsync';
import {
  getDb,
  listDiseases,
  listMedications,
  listProcedures,
  listScales,
  normalizeSearchText,
} from '@/database';
import { Card, Chip, EmptyState, ErrorState, Field, LoadingState, Screen, ScreenHeader, Txt, type IoniconName } from '@/components/ui';

type Tipo = 'medicamento' | 'enfermedad' | 'procedimiento' | 'escala';

type LibItem = { id: string; slug: string; title: string; subtitle: string; meta?: string };

const CONFIG: Record<Tipo, { title: string; subtitle: string; icon: IoniconName; placeholder: string }> = {
  medicamento: { title: 'Medicamentos', subtitle: 'Fichas de administración y cuidados de enfermería', icon: 'medkit-outline', placeholder: 'Buscar medicamento o grupo…' },
  enfermedad: { title: 'Enfermedades y condiciones', subtitle: 'Valoración, cuidados y criterios de referencia', icon: 'pulse-outline', placeholder: 'Buscar enfermedad o categoría…' },
  procedimiento: { title: 'Procedimientos y técnicas', subtitle: 'Objetivo, material, pasos y cuidados', icon: 'hand-left-outline', placeholder: 'Buscar procedimiento o categoría…' },
  escala: { title: 'Escalas clínicas', subtitle: 'Interpretación y calculadoras relacionadas', icon: 'stats-chart-outline', placeholder: 'Buscar escala…' },
};

function isTipo(value: string): value is Tipo {
  return value === 'medicamento' || value === 'enfermedad' || value === 'procedimiento' || value === 'escala';
}

export default function BibliotecaListaScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ tipo: string }>();
  const tipo = typeof params.tipo === 'string' && isTipo(params.tipo) ? params.tipo : null;
  const [query, setQuery] = useState('');

  const load = useCallback(async (): Promise<LibItem[] | null> => {
    if (!tipo) return null;
    const db = await getDb();
    if (tipo === 'medicamento') {
      const rows = await listMedications(db);
      return rows.map((r) => ({ id: r.id, slug: r.slug, title: r.generic_name, subtitle: r.pharmacological_group, meta: r.presentations[0] }));
    }
    if (tipo === 'enfermedad') {
      const rows = await listDiseases(db);
      return rows.map((r) => ({ id: r.id, slug: r.slug, title: r.name, subtitle: r.category }));
    }
    if (tipo === 'procedimiento') {
      const rows = await listProcedures(db);
      return rows.map((r) => ({ id: r.id, slug: r.slug, title: r.name, subtitle: r.category }));
    }
    const rows = await listScales(db);
    return rows.map((r) => ({ id: r.id, slug: r.slug, title: r.full_name, subtitle: r.purpose, meta: r.name }));
  }, [tipo]);

  const { data, loading, error, reload } = useAsync(load, [load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = normalizeSearchText(query);
    if (!q) return data;
    return data.filter((item) => normalizeSearchText(`${item.title} ${item.subtitle} ${item.meta ?? ''}`).includes(q));
  }, [data, query]);

  if (!tipo) {
    return (
      <Screen header={<ScreenHeader title="Biblioteca" />}>
        <EmptyState
          icon="library-outline"
          title="Categoría no encontrada"
          message="Regresa a la biblioteca para elegir medicamentos, enfermedades, procedimientos o escalas."
          actionLabel="Ir a Biblioteca"
          onAction={() => router.replace('/(tabs)/biblioteca')}
        />
      </Screen>
    );
  }

  const config = CONFIG[tipo];
  const color = tipo === 'medicamento' ? theme.colors.primary : tipo === 'enfermedad' ? theme.colors.danger : tipo === 'procedimiento' ? theme.colors.success : theme.colors.gold;

  return (
    <Screen header={<ScreenHeader title={config.title} subtitle={config.subtitle} />}>
      <Field
        icon="search-outline"
        placeholder={config.placeholder}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />

      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={config.icon} size={16} color={color} />
            <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
              {filtered.length} de {data.length} {data.length === 1 ? 'ficha' : 'fichas'}
            </Txt>
          </View>
          {filtered.length === 0 ? (
            <EmptyState
              icon="search-outline"
              title="Sin resultados"
              message={data.length === 0 ? 'Aún no hay fichas disponibles en esta categoría.' : `No encontramos fichas que coincidan con "${query.trim()}". Prueba con otra palabra.`}
            />
          ) : (
            filtered.map((item) => (
              <Card
                key={item.id}
                onPress={() => router.push({ pathname: '/biblioteca/[tipo]/[slug]', params: { tipo, slug: item.slug } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}
                padding="sm"
              >
                <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: `${color}1A` }}>
                  <Ionicons name={config.icon} size={20} color={color} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="subheading" weight="bold">
                    {item.title}
                  </Txt>
                  <Txt variant="small" color="textMuted" numberOfLines={2}>
                    {item.subtitle}
                  </Txt>
                  {item.meta ? (
                    <Chip label={item.meta} tone="neutral" />
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}
