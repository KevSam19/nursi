import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import { countStudyStats, getDb, listFlashcards, listSubjects, type SubjectSummary } from '@/database';
import { Card, Chip, ErrorState, FadeIn, IconBadge, LoadingState, ProgressBar, Screen, SectionTitle, Txt } from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { Ionicons } from '@expo/vector-icons';

type LearnData = {
  subjects: SubjectSummary[];
  dueCards: number;
  stats: Awaited<ReturnType<typeof countStudyStats>>;
};

export default function AprenderScreen() {
  const theme = useTheme();
  const router = useRouter();

  const load = useCallback(async (): Promise<LearnData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [subjects, cards, stats] = await Promise.all([
      listSubjects(db, profile.id),
      listFlashcards(db, profile.id, { dueOnly: true }),
      countStudyStats(db, profile.id),
    ]);
    return { subjects, dueCards: cards.length, stats };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const overall = data ? data.subjects.reduce((sum, s) => sum + s.completed_count, 0) : 0;
  const totalLessons = data ? data.subjects.reduce((sum, s) => sum + s.lesson_count, 0) : 0;
  const overallPercent = totalLessons > 0 ? Math.round((overall / totalLessons) * 100) : 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="title">Aprender</Txt>
          <Txt variant="small" color="textMuted">
            {data ? `${data.subjects.length} materias · ${totalLessons} lecciones` : 'Tu plan de estudio'}
          </Txt>
        </View>
        <PulsI mood="estudiando" size={86} />
      </View>

      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <>
          <Card tone="primary" style={{ gap: theme.space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ gap: 2 }}>
                <Txt variant="caption" color="textMuted">
                  Avance general
                </Txt>
                <Txt variant="heading" weight="extrabold">
                  {overall} de {totalLessons} lecciones
                </Txt>
              </View>
              <Txt variant="title" weight="extrabold" color="primary">
                {overallPercent}%
              </Txt>
            </View>
            <ProgressBar percent={overallPercent} height={10} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Chip icon="checkmark-done-outline" label={`${data.stats.lessonsCompleted} completadas`} tone="success" />
              <Chip icon="clipboard-outline" label={`${data.stats.quizzesTaken} exámenes`} tone="primary" />
              {data.stats.bestScore !== null ? <Chip icon="star-outline" label={`Mejor: ${data.stats.bestScore}%`} tone="gold" /> : null}
            </View>
          </Card>

          <Card onPress={() => router.push('/tarjetas')} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
            <IconBadge icon="layers-outline" color={theme.colors.gold} bg={theme.colors.warningSoft} size={46} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="subheading" weight="bold">
                Tarjetas de memoria
              </Txt>
              <Txt variant="small" color="textMuted">
                {data.dueCards > 0 ? `${data.dueCards} tarjetas listas para repasar hoy` : 'Todo repasado por hoy. ¡Vuelve mañana!'}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </Card>

          <SectionTitle title="Materias" subtitle="Elige una materia para ver sus lecciones" />
          {data.subjects.map((subject, index) => (
            <FadeIn key={subject.id} delay={Math.min(index * 60, 420)}>
            <Card
              onPress={() => router.push({ pathname: '/materia/[slug]', params: { slug: subject.slug } })}
              style={{ gap: theme.space.sm }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                <IconBadge icon="book-outline" size={46} color={subject.color} bg={`${subject.color}22`} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="caption" color="textMuted">
                    {subject.area}
                  </Txt>
                  <Txt variant="subheading" weight="bold">
                    {subject.title}
                  </Txt>
                </View>
                <Txt variant="small" weight="bold" color="primary">
                  {subject.progress_percent}%
                </Txt>
              </View>
              <Txt variant="small" color="textMuted" numberOfLines={2}>
                {subject.description}
              </Txt>
              <ProgressBar percent={subject.progress_percent} color={subject.color} />
              <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                {subject.completed_count} de {subject.lesson_count} lecciones completadas
              </Txt>
            </Card>
            </FadeIn>
          ))}
          {data.subjects.length === 0 ? (
            <Card tone="alt">
              <Txt variant="small" color="textMuted">
                No hay materias disponibles. Cierra y vuelve a abrir la app para recargar el contenido.
              </Txt>
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
