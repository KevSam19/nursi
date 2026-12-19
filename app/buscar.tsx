import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { getDb, globalSearch, SEARCH_HINTS, type SearchKind, type SearchResult } from '@/database';
import { Card, Chip, EmptyState, ErrorState, IconBadge, InfoNote, LoadingState, Screen, ScreenHeader, Txt, type IoniconName } from '@/components/ui';
import { Field } from '@/components/ui';
import { tapFeedback } from '@/utils/haptics';

const KIND_LABEL: Record<SearchKind, string> = {
  subject: 'Materia',
  lesson: 'Lección',
  calculator: 'Calculadora',
  medication: 'Medicamento',
  disease: 'Enfermedad',
  procedure: 'Procedimiento',
  scale: 'Escala',
  note: 'Apunte',
};

export default function BuscarScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');

  const load = useCallback(async (): Promise<SearchResult[] | null> => {
    const profile = useProfileStore.getState().profile;
    const trimmed = query.trim();
    if (!profile || trimmed.length < 2) return null;
    const db = await getDb();
    return globalSearch(db, profile.id, trimmed, 6);
  }, [query]);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const trimmed = query.trim();
  const active = trimmed.length >= 2;

  return (
    <Screen header={<ScreenHeader title="Buscar" subtitle="En toda la app, sin conexión" />}>
      <Field
        icon="search-outline"
        placeholder="Medicamento, tema, calculadora, apunte…"
        value={query}
        onChangeText={setQuery}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />

      {!active ? (
        <>
          <InfoNote tone="info" icon="cloud-offline-outline" text="La búsqueda es 100 % local: revisa tus materias, calculadoras, biblioteca clínica y apuntes sin enviar datos a ningún servidor." />
          <View style={{ gap: theme.space.xs }}>
            <Txt variant="label" color="textMuted">
              Prueba con
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.xs }}>
              {SEARCH_HINTS.map((hint) => (
                <Chip key={hint.label} label={hint.label} icon="search-outline" onPress={() => setQuery(hint.query)} />
              ))}
            </View>
          </View>
        </>
      ) : null}

      {active && loading && !data ? <LoadingState label="Buscando…" /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {active && data && data.length === 0 && !loading ? (
        <EmptyState
          icon="search-outline"
          title="Sin coincidencias"
          message={`No encontramos resultados para "${trimmed}". Revisa la ortografía o prueba con un término más general.`}
        />
      ) : null}

      {active && data && data.length > 0 ? (
        <>
          <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
            {data.length} {data.length === 1 ? 'resultado' : 'resultados'}
          </Txt>
          {data.map((item) => (
            <Card
              key={`${item.kind}_${item.id}`}
              onPress={() => {
                void tapFeedback('light');
                router.push(item.href as Href);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}
              padding="sm"
            >
              <IconBadge icon={item.icon as IoniconName} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="subheading" weight="bold" numberOfLines={2}>
                  {item.title}
                </Txt>
                <Txt variant="small" color="textMuted" numberOfLines={1}>
                  {item.subtitle}
                </Txt>
              </View>
              <Chip label={KIND_LABEL[item.kind]} />
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
