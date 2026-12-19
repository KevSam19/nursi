import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import {
  getDb,
  getLessonDetail,
  isFavorite,
  parseKeyConcepts,
  parseLessonContent,
  parseObjectives,
  saveLessonProgress,
  toggleFavorite,
} from '@/database';
import type { ContentBlock } from '@/content/types';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  InfoNote,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
  SectionTitle,
  Txt,
  type IoniconName,
} from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { celebrateAchievements, usePulsiStore } from '@/stores/usePulsi';
import { minutesToClock } from '@/utils/format';
import { tapFeedback } from '@/utils/haptics';

type LessonData = {
  detail: NonNullable<Awaited<ReturnType<typeof getLessonDetail>>>;
  favorite: boolean;
};

function Block({ block }: { block: ContentBlock }) {
  const theme = useTheme();
  if (block.kind === 'paragraph') {
    return (
      <Txt variant="body" color="text" style={{ lineHeight: Math.round(theme.size.body * theme.textScale * 1.55) }}>
        {block.text}
      </Txt>
    );
  }
  if (block.kind === 'list') {
    return (
      <View style={{ gap: 6 }}>
        {block.title ? (
          <Txt variant="subheading" weight="semibold">
            {block.title}
          </Txt>
        ) : null}
        {block.items.map((item, index) => (
          <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.primary, marginTop: Math.round(theme.size.body * theme.textScale * 0.62) }} />
            <Txt variant="body" color="text" style={{ flex: 1 }}>
              {item}
            </Txt>
          </View>
        ))}
      </View>
    );
  }
  if (block.kind === 'steps') {
    return (
      <View style={{ gap: theme.space.xs }}>
        {block.title ? (
          <Txt variant="subheading" weight="semibold">
            {block.title}
          </Txt>
        ) : null}
        {block.items.map((item, index) => (
          <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
              <Txt variant="caption" weight="bold" color="primary">
                {index + 1}
              </Txt>
            </View>
            <Txt variant="body" color="text" style={{ flex: 1 }}>
              {item}
            </Txt>
          </View>
        ))}
      </View>
    );
  }
  const tone = block.tone === 'warning' ? 'warning' : block.tone === 'tip' ? 'success' : 'info';
  return <InfoNote tone={tone} title={block.title} text={block.text} />;
}

const BLOCK_ICONS: Record<ContentBlock['kind'], IoniconName> = {
  paragraph: 'reader-outline',
  list: 'list-outline',
  callout: 'information-circle-outline',
  steps: 'footsteps-outline',
};

export default function LeccionScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const lessonId = typeof params.id === 'string' ? params.id : '';
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<LessonData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !lessonId) return null;
    const db = await getDb();
    let detail = await getLessonDetail(db, lessonId, profile.id);
    if (!detail) return null;
    if (!detail.progress) {
      // Abrir la lección la marca "en curso" (15 %); completarla otorga el XP.
      await saveLessonProgress(db, profile.id, lessonId, 15, 0);
      detail = await getLessonDetail(db, lessonId, profile.id);
      if (!detail) return null;
    }
    const favorite = await isFavorite(db, profile.id, 'lesson', lessonId);
    return { detail, favorite };
  }, [lessonId]);

  const { data, loading, error, reload, setData } = useAsync(load, [load]);

  const toggleFav = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !data) return;
    const db = await getDb();
    const result = await toggleFavorite(db, profile.id, 'lesson', lessonId);
    setData((prev) => (prev ? { ...prev, favorite: result.isFavorite } : prev));
    celebrateAchievements(result.newlyEarned);
    void useProfileStore.getState().refresh();
  };

  const completeLesson = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !data || busy) return;
    setBusy(true);
    try {
      const db = await getDb();
      const result = await saveLessonProgress(db, profile.id, lessonId, 100, 0);
      await reload();
      await useProfileStore.getState().refresh();
      if (result.completedNow) {
        void tapFeedback('success');
        usePulsiStore.getState().celebrate({
          title: '¡Lección completada!',
          message: `Sumaste ${result.xpAwarded} XP. PULSI está orgulloso de tu constancia.`,
          mood: 'celebrando',
          xp: result.xpAwarded,
        });
      }
      celebrateAchievements(result.newlyEarned);
    } catch (err) {
      usePulsiStore.getState().celebrate({
        title: 'No se pudo guardar',
        message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
        mood: 'confundido',
      });
    } finally {
      setBusy(false);
    }
  };

  const detail = data?.detail;
  const progress = detail?.progress;
  const completed = progress?.status === 'completed';
  const blocks = detail ? parseLessonContent(detail.lesson) : [];
  const objectives = detail ? parseObjectives(detail.lesson) : [];
  const concepts = detail ? parseKeyConcepts(detail.lesson) : [];

  return (
    <Screen
      header={
        <ScreenHeader
          title={detail?.subject.title ?? 'Lección'}
          subtitle={detail?.lesson.title}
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
        <EmptyState icon="document-text-outline" title="Lección no encontrada" message="El contenido pudo cambiar. Regresa a la materia para ver las lecciones disponibles." actionLabel="Regresar" onAction={() => router.back()} />
      ) : null}

      {detail ? (
        <>
          <View style={{ gap: theme.space.xs }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Chip label={detail.subject.area} tone="primary" />
              <Chip icon="time-outline" label={minutesToClock(detail.lesson.estimated_minutes)} />
              {detail.lesson.reviewed_at ? <Chip icon="calendar-outline" label={`Revisado ${detail.lesson.reviewed_at}`} /> : null}
            </View>
            <Txt variant="title">{detail.lesson.title}</Txt>
            <Txt variant="body" color="textMuted">
              {detail.lesson.intro}
            </Txt>
            {progress ? (
              <View style={{ gap: 4, marginTop: theme.space.xs }}>
                <ProgressBar percent={progress.progress} />
                <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                  {completed ? 'Lección completada' : `Avance guardado: ${progress.progress}%`}
                </Txt>
              </View>
            ) : null}
          </View>

          {objectives.length > 0 ? (
            <Card tone="primary" style={{ gap: theme.space.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
                <Ionicons name="flag-outline" size={20} color={theme.colors.primary} />
                <Txt variant="subheading" weight="bold">
                  Al terminar podrás…
                </Txt>
              </View>
              {objectives.map((objective, index) => (
                <View key={index} style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'flex-start' }}>
                  <Ionicons name="checkmark-circle-outline" size={18} color={theme.colors.primary} style={{ marginTop: 2 }} />
                  <Txt variant="small" color="text" style={{ flex: 1 }}>
                    {objective}
                  </Txt>
                </View>
              ))}
            </Card>
          ) : null}

          {blocks.length > 0 ? (
            <Card style={{ gap: theme.space.md }}>
              {blocks.map((block, index) => (
                <View key={index} style={{ gap: theme.space.md }}>
                  {index > 0 ? <View style={{ height: 1, backgroundColor: theme.colors.border }} /> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name={BLOCK_ICONS[block.kind]} size={15} color={theme.colors.textMuted} />
                    <Txt variant="caption" color="textMuted">
                      {block.kind === 'paragraph' ? 'Explicación' : block.kind === 'list' ? 'Puntos clave' : block.kind === 'steps' ? 'Paso a paso' : 'Nota'}
                    </Txt>
                  </View>
                  <Block block={block} />
                </View>
              ))}
            </Card>
          ) : null}

          {concepts.length > 0 ? (
            <>
              <SectionTitle title="Conceptos clave" subtitle="Se convierten en tarjetas de memoria para repasar" />
              {concepts.map((concept, index) => (
                <Card key={index} style={{ gap: 4 }}>
                  <Txt variant="subheading" weight="bold" color="primary">
                    {concept.term}
                  </Txt>
                  <Txt variant="body" color="textMuted">
                    {concept.definition}
                  </Txt>
                </Card>
              ))}
            </>
          ) : null}

          {detail.lesson.example ? (
            <Card tone="alt" style={{ gap: theme.space.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
                <Ionicons name="bulb-outline" size={20} color={theme.colors.gold} />
                <Txt variant="subheading" weight="bold">
                  Caso ejemplo
                </Txt>
              </View>
              <Txt variant="body" color="text">
                {detail.lesson.example}
              </Txt>
            </Card>
          ) : null}

          {completed ? (
            <Card tone="alt" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <PulsI mood="feliz" size={76} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="subheading" weight="bold" color="success">
                  Lección completada
                </Txt>
                <Txt variant="small" color="textMuted">
                  Puedes volver a leerla cuando quieras. El avance ya está guardado.
                </Txt>
              </View>
            </Card>
          ) : (
            <AppButton
              label={busy ? 'Guardando…' : 'Marcar lección como completada'}
              icon="checkmark-circle-outline"
              size="lg"
              fullWidth
              loading={busy}
              onPress={() => void completeLesson()}
            />
          )}
          {!completed ? (
            <Txt variant="caption" color="textMuted" align="center" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
              Ganarás 30 XP y tu racha diaria se mantendrá activa.
            </Txt>
          ) : null}

          {detail.quiz ? (
            <Card style={{ gap: theme.space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                <PulsI mood="motivando" size={72} />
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
                {detail.attempts > 0 && detail.bestScore !== null ? (
                  <Chip icon="star-outline" label={`Mejor: ${detail.bestScore}% (${detail.attempts} intentos)`} tone="gold" />
                ) : null}
              </View>
              <AppButton
                label={detail.attempts > 0 ? 'Volver a presentar examen' : 'Presentar examen'}
                icon="clipboard-outline"
                onPress={() => router.push({ pathname: '/examen/[quizId]', params: { quizId: detail.quiz!.id } })}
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
