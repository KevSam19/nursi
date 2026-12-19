import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { getDb, gradeFlashcard, listFlashcards, type FlashcardWithProgress } from '@/database';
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
  Txt,
} from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { celebrateAchievements, usePulsiStore } from '@/stores/usePulsi';
import { tapFeedback } from '@/utils/haptics';

type CardsData = { due: FlashcardWithProgress[]; total: number };

export default function TarjetasScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [grading, setGrading] = useState(false);
  const [finished, setFinished] = useState(false);

  const load = useCallback(async (): Promise<CardsData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [due, all] = await Promise.all([listFlashcards(db, profile.id, { dueOnly: true }), listFlashcards(db, profile.id)]);
    return { due, total: all.length };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);

  const current = data?.due[index];

  const restart = async () => {
    setIndex(0);
    setFlipped(false);
    setReviewed(0);
    setXpEarned(0);
    setFinished(false);
    await reload();
  };

  const grade = async (value: 0 | 1 | 2 | 3) => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !current || grading) return;
    setGrading(true);
    try {
      const db = await getDb();
      const result = await gradeFlashcard(db, profile.id, current.id, value);
      void tapFeedback(value === 0 ? 'warning' : value === 3 ? 'success' : 'light');
      setReviewed((n) => n + 1);
      setXpEarned((x) => x + result.xpAwarded);
      celebrateAchievements(result.newlyEarned);
      await useProfileStore.getState().refresh();
      const totalDue = data?.due.length ?? 0;
      if (index + 1 >= totalDue) {
        setFinished(true);
        void tapFeedback('success');
      } else {
        setIndex((i) => i + 1);
        setFlipped(false);
      }
    } catch (err) {
      usePulsiStore.getState().celebrate({
        title: 'No se pudo guardar el repaso',
        message: err instanceof Error ? err.message : 'Inténtalo otra vez.',
        mood: 'confundido',
      });
    } finally {
      setGrading(false);
    }
  };

  const totalDue = data?.due.length ?? 0;

  return (
    <Screen header={<ScreenHeader title="Tarjetas de memoria" subtitle="Repetición espaciada" />}>
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data && finished ? (
        <>
          <Card tone="primary" style={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.xl }}>
            <PulsI mood="celebrando" size={160} />
            <Txt variant="title" align="center">
              ¡Sesión de repaso completada!
            </Txt>
            <Txt variant="body" color="textMuted" align="center">
              Repasaste {reviewed} {reviewed === 1 ? 'tarjeta' : 'tarjetas'}. PULSI anotó tus respuestas para mostrártelas de nuevo justo cuando toca.
            </Txt>
            <Chip icon="sparkles-outline" label={`+${xpEarned} XP`} tone="gold" />
          </Card>
          <AppButton label="Volver a Aprender" icon="school-outline" size="lg" fullWidth onPress={() => router.replace('/(tabs)/aprender')} />
          <AppButton label="Repasar de nuevo" icon="refresh-outline" variant="soft" fullWidth onPress={() => void restart()} />
        </>
      ) : null}

      {data && !finished && totalDue === 0 ? (
        <EmptyState
          icon="checkmark-done-circle-outline"
          title="Todo repasado por hoy"
          message={data.total > 0 ? 'Tus tarjetas están al día. Vuelve mañana para reforzar lo aprendido o completa más lecciones para crear nuevas tarjetas.' : 'Las tarjetas se crean con los conceptos clave de cada lección. Empieza por una materia en Aprender.'}
          actionLabel="Ir a Aprender"
          onAction={() => router.replace('/(tabs)/aprender')}
        />
      ) : null}

      {data && !finished && current ? (
        <>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="label" color="textMuted">
                Tarjeta {index + 1} de {totalDue}
              </Txt>
              <Txt variant="label" color="primary">
                {reviewed} repasadas
              </Txt>
            </View>
            <ProgressBar percent={(index / totalDue) * 100} />
          </View>

          <Pressable
            onPress={() => {
              void tapFeedback('light');
              setFlipped((f) => !f);
            }}
            accessibilityRole="button"
            accessibilityLabel={flipped ? 'Ocultar respuesta' : 'Mostrar respuesta'}
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.xl,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: theme.space.xl,
              minHeight: 280,
              justifyContent: 'center',
              alignItems: 'center',
              gap: theme.space.md,
              ...theme.shadow.card,
            }}
          >
            <PulsI mood={flipped ? 'motivando' : 'pensando'} size={96} />
            {!flipped ? (
              <>
                <Txt variant="caption" color="textMuted">
                  Pregunta
                </Txt>
                <Txt variant="heading" weight="bold" align="center">
                  {current.front}
                </Txt>
                {current.hint ? (
                  <Txt variant="small" color="textMuted" align="center">
                    Pista: {current.hint}
                  </Txt>
                ) : null}
                <Chip icon="eye-outline" label="Toca para ver la respuesta" tone="primary" />
              </>
            ) : (
              <>
                <Txt variant="caption" color="primary">
                  Respuesta
                </Txt>
                <Txt variant="heading" weight="bold" align="center" color="primary">
                  {current.front}
                </Txt>
                <View style={{ height: 1, backgroundColor: theme.colors.border, alignSelf: 'stretch' }} />
                <Txt variant="body" align="center" style={{ lineHeight: Math.round(theme.size.subheading * theme.textScale * 1.45) }}>
                  {current.back}
                </Txt>
              </>
            )}
          </Pressable>

          {!flipped ? (
            <AppButton label="Mostrar respuesta" icon="eye-outline" size="lg" fullWidth onPress={() => { void tapFeedback('light'); setFlipped(true); }} />
          ) : (
            <View style={{ gap: theme.space.xs }}>
              <Txt variant="caption" color="textMuted" align="center" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                ¿Qué tan bien la recordaste?
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.xs }}>
                <AppButton label="Otra vez" icon="close-circle-outline" variant="danger" onPress={() => void grade(0)} disabled={grading} style={{ flexGrow: 1, flexBasis: '47%' }} />
                <AppButton label="Difícil" icon="sad-outline" variant="soft" onPress={() => void grade(1)} disabled={grading} style={{ flexGrow: 1, flexBasis: '47%' }} />
                <AppButton label="Bien" icon="happy-outline" onPress={() => void grade(2)} disabled={grading} style={{ flexGrow: 1, flexBasis: '47%' }} />
                <AppButton label="Fácil" icon="rocket-outline" variant="secondary" onPress={() => void grade(3)} disabled={grading} style={{ flexGrow: 1, flexBasis: '47%' }} />
              </View>
            </View>
          )}

          <InfoNote tone="info" icon="repeat-outline" text="Las tarjetas que marques como 'Otra vez' vuelven en 10 minutos; las demás se espacian según qué tan fácil te resultaron." />
        </>
      ) : null}

      {data && totalDue > 0 && !finished ? (
        <AppButton label="Salir del repaso" variant="ghost" icon="exit-outline" onPress={() => router.back()} fullWidth />
      ) : null}
    </Screen>
  );
}
