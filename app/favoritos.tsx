import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import { getDb, listFavorites, toggleFavorite, type FavoriteEntityType, type FavoriteItem } from '@/database';
import { AppButton, Card, Chip, EmptyState, ErrorState, IconBadge, LoadingState, Screen, ScreenHeader, Txt, type IoniconName } from '@/components/ui';
import { usePulsiStore } from '@/stores/usePulsi';
import { formatDate } from '@/utils/format';

const TYPE_META: Record<FavoriteEntityType, { label: string; icon: IoniconName }> = {
  medication: { label: 'Medicamento', icon: 'medkit-outline' },
  disease: { label: 'Enfermedad', icon: 'pulse-outline' },
  procedure: { label: 'Procedimiento', icon: 'hand-left-outline' },
  scale: { label: 'Escala', icon: 'stats-chart-outline' },
  lesson: { label: 'Lección', icon: 'document-text-outline' },
  subject: { label: 'Materia', icon: 'school-outline' },
  note: { label: 'Apunte', icon: 'create-outline' },
};

export default function FavoritosScreen() {
  const theme = useTheme();
  const router = useRouter();

  const load = useCallback(async (): Promise<FavoriteItem[] | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    return listFavorites(db, profile.id);
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const remove = async (item: FavoriteItem) => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return;
    try {
      const db = await getDb();
      await toggleFavorite(db, profile.id, item.entity_type, item.entity_id);
      await reload();
      await useProfileStore.getState().refresh();
    } catch (err) {
      usePulsiStore.getState().celebrate({
        title: 'No se pudo quitar',
        message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
        mood: 'confundido',
      });
    }
  };

  return (
    <Screen header={<ScreenHeader title="Favoritos" subtitle="Lo que guardaste para volver rápido" />}>
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data && data.length === 0 ? (
        <EmptyState
          icon="star-outline"
          title="Aún no tienes favoritos"
          message="Toca 'Guardar' en una lección, materia o ficha de la biblioteca para encontrarla aquí."
          actionLabel="Explorar biblioteca"
          onAction={() => router.push('/(tabs)/biblioteca')}
        />
      ) : null}

      {data && data.length > 0 ? (
        <>
          <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
            {data.length} {data.length === 1 ? 'elemento guardado' : 'elementos guardados'}
          </Txt>
          {data.map((item) => {
            const meta = TYPE_META[item.entity_type];
            return (
              <Card key={item.id} style={{ gap: theme.space.xs }} padding="sm">
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                  <IconBadge icon={meta.icon} size={42} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="subheading" weight="bold" numberOfLines={2}>
                      {item.title}
                    </Txt>
                    <Txt variant="small" color="textMuted" numberOfLines={1}>
                      {item.subtitle}
                    </Txt>
                    <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                      Guardado el {formatDate(item.created_at)}
                    </Txt>
                  </View>
                  <Chip label={meta.label} />
                </View>
                <View style={{ flexDirection: 'row', gap: theme.space.xs }}>
                  <AppButton
                    label="Abrir"
                    icon="open-outline"
                    size="sm"
                    onPress={() => {
                      if (item.href) router.push(item.href as Href);
                    }}
                    style={{ flex: 1 }}
                  />
                  <AppButton label="Quitar" icon="trash-outline" size="sm" variant="soft" onPress={() => void remove(item)} style={{ flex: 1 }} />
                </View>
              </Card>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}
