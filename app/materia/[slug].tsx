import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import { getDb, getSubjectDetail, isFavorite, toggleFavorite } from '@/database';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  IconBadge,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
  SectionTitle,
  Txt,
} from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { celebrateAchievements } from '@/stores/usePulsi';
import { minutesToClock } from '@/utils/format';

type SubjectData = {
  detail: NonNullable<Awaited<ReturnType<typeof getSubjectDetail>>>;
  favorite: boolean;
};

export default function MateriaScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ slug: string }>();
  const slug = typeof params.slug === 'string' ? params.slug : '';

  const load = useCallback(async (): Promise<SubjectData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !slug) return null;
    const db = await getDb();
    const detail = await getSubjectDetail(db, slug, profile.id);
    if (!detail) return null;
    const favorite = await isFavorite(db, profile.id, 'subject', detail.subject.id);
    return { detail, favorite };
  }, [slug]);

  const { data, loading, error, reload, setData } = useAsync(load, [load]);
  useFocusReload(reload);

  const toggleFav = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !data) return;
    const db = await getDb();
    const result = await toggleFavorite(db, profile.id, 'subject', data.detail.subject.id);
    setData((prev) => (prev ? { ...prev, favorite: result.isFavorite } : prev));
    celebrateAchievements(result.newlyEarned);
    void useProfileStore.getState().refresh();
  };

  const detail = data?.detail;
  const completed = detail ? detail.lessons.filter((l) => l.status === 'completed').length : 0;
  const total = detail?.lessons.length ?? 0;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <Screen
      header={
        <ScreenHeader
          title={detail?.subject.title ?? 'Materia'}
          subtitle={detail?.subject.area}
          right={
            data ? (
              <AppButton
                label={data.favorite ? 'Guardada' : 'Guardar'}
                icon={data.favorite ? 'heart' : 'heart-outline'}
                variant="soft"
                size="sm"
                onPress={() => void toggleFav()}
              />
            ) : undefined
          }
        />
      }
    >
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && !data ? (
        <EmptyState icon="school-outline" title="Materia no encontrada" message="Puede que el contenido se haya actualizado. Regresa a Aprender para ver las materias disponibles." actionLabel="Volver" onAction={() => router.back()} />
      ) : null}

      {detail ? (
        <>
          <Card style={{ gap: theme.space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <IconBadge icon="book-outline" size={50} color={detail.subject.color} bg={`${detail.subject.color}22`} />
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="heading" weight="extrabold">
                  {detail.subject.title}
                </Txt>
                <Chip label={detail.subject.area} tone="primary" />
              </View>
            </View>
            <Txt variant="body" color="textMuted">
              {detail.subject.description}
            </Txt>
            <ProgressBar percent={percent} color={detail.subject.color} />
            <Txt variant="small" color="textMuted">
              {completed} de {total} lecciones completadas · {percent}%
            </Txt>
          </Card>

          <SectionTitle title="Lecciones" subtitle="Desliza y elige la siguiente lección" />
          {detail.lessons.map((lesson, index) => {
            const done = lesson.status === 'completed';
            return (
              <Card
                key={lesson.id}
                onPress={() => router.push({ pathname: '/leccion/[id]', params: { id: lesson.id } })}
                style={{ gap: theme.space.xs }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: done ? theme.colors.successSoft : theme.colors.primarySoft,
                    }}
                  >
                    {done ? (
                      <Ionicons name="checkmark" size={18} color={theme.colors.success} />
                    ) : (
                      <Txt variant="small" weight="bold" color="primary">
                        {index + 1}
                      </Txt>
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="subheading" weight="bold">
                      {lesson.title}
                    </Txt>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                        {minutesToClock(lesson.estimated_minutes)}
                      </Txt>
                      {done ? (
                        <Chip label="Completada" tone="success" icon="checkmark-circle-outline" />
                      ) : lesson.status === 'in_progress' ? (
                        <Chip label={`En curso · ${lesson.progress}%`} tone="warning" icon="play-circle-outline" />
                      ) : (
                        <Chip label="Sin empezar" />
                      )}
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
                </View>
                <Txt variant="small" color="textMuted" numberOfLines={2}>
                  {lesson.intro}
                </Txt>
                {lesson.quiz_id ? (
                  <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                    Incluye examen de {lesson.question_count} preguntas
                  </Txt>
                ) : null}
              </Card>
            );
          })}

          {completed === total && total > 0 ? (
            <Card tone="alt" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <PulsI mood="celebrando" size={80} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="subheading" weight="bold">
                  ¡Materia completada!
                </Txt>
                <Txt variant="small" color="textMuted">
                  Repasa con el examen de la materia o con las tarjetas de memoria.
                </Txt>
              </View>
            </Card>
          ) : null}

          {detail.quiz ? (
            <Card style={{ gap: theme.space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                <IconBadge icon="clipboard-outline" size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="subheading" weight="bold">
                    {detail.quiz.title}
                  </Txt>
                  <Txt variant="small" color="textMuted">
                    {detail.quiz.description}
                  </Txt>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Chip icon="help-circle-outline" label={`${detail.quiz.question_count} preguntas`} />
                <Chip icon="checkmark-done-outline" label={`Aprobar con ${detail.quiz.pass_score}%`} tone="success" />
              </View>
              <AppButton
                label="Presentar examen de la materia"
                icon="clipboard-outline"
                onPress={() => router.push({ pathname: '/examen/[quizId]', params: { quizId: detail.quiz!.id } })}
                size="sm"
              />
            </Card>
          ) : null}

          <AppButton
            label="Repasar tarjetas de memoria"
            icon="layers-outline"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/tarjetas')}
          />
        </>
      ) : null}
    </Screen>
  );
}
