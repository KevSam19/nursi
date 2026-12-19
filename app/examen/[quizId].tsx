import React, { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { getDb, getQuizBundle, submitQuizAttempt, type QuizSubmission } from '@/database';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  IconBadge,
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

type QuizBundle = NonNullable<Awaited<ReturnType<typeof getQuizBundle>>>;
type Phase = 'intro' | 'taking' | 'result';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function ExamenScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ quizId: string }>();
  const quizId = typeof params.quizId === 'string' ? params.quizId : '';
  const [phase, setPhase] = useState<Phase>('intro');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<QuizSubmission | null>(null);
  const startedAt = useRef<number>(Date.now());

  const load = useCallback(async (): Promise<QuizBundle | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !quizId) return null;
    const db = await getDb();
    return getQuizBundle(db, quizId, profile.id);
  }, [quizId]);

  const { data, loading, error, reload } = useAsync(load, [load]);

  const start = () => {
    void tapFeedback('medium');
    startedAt.current = Date.now();
    setAnswers({});
    setIndex(0);
    setSubmission(null);
    setPhase('taking');
  };

  const retry = async () => {
    await reload();
    start();
  };

  const submit = async () => {
    const profile = useProfileStore.getState().profile;
    if (!profile || !data || submitting) return;
    setSubmitting(true);
    try {
      const db = await getDb();
      const payload = data.questions.map((q) => ({ questionId: q.id, selectedIndex: answers[q.id] ?? -1 }));
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
      const result = await submitQuizAttempt(db, profile.id, quizId, payload, durationSec);
      setSubmission(result);
      setPhase('result');
      void tapFeedback(result.passed ? 'success' : 'warning');
      usePulsiStore.getState().celebrate({
        title: result.passed ? `¡Aprobado con ${result.score}%!` : `Obtuviste ${result.score}%`,
        message: result.passed
          ? `Respondiste ${result.correct} de ${result.total}. Ganaste ${result.xpAwarded} XP. Sigue repasando para dominar el tema.`
          : `Necesitas ${result.passScore}% para aprobar. Revisa las explicaciones y vuelve a intentarlo: ganaste ${result.xpAwarded} XP por practicar.`,
        mood: result.passed ? 'celebrando' : 'motivando',
        xp: result.xpAwarded,
      });
      celebrateAchievements(result.newlyEarned);
      await useProfileStore.getState().refresh();
      await reload();
    } catch (err) {
      usePulsiStore.getState().celebrate({
        title: 'No se pudo calificar',
        message: err instanceof Error ? err.message : 'Inténtalo de nuevo.',
        mood: 'confundido',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const quiz = data?.quiz;
  const questions = data?.questions ?? [];
  const current = questions[index];
  const selected = current ? answers[current.id] : undefined;
  const answeredCount = Object.keys(answers).length;

  return (
    <Screen
      scroll={phase !== 'taking'}
      header={<ScreenHeader title={quiz?.title ?? 'Examen'} subtitle={data?.subject?.title} onBack={phase === 'taking' ? () => setPhase('intro') : undefined} />}
    >
      {loading && !data && phase !== 'result' ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}
      {!loading && !error && !data && phase !== 'result' ? (
        <EmptyState icon="clipboard-outline" title="Examen no encontrado" message="Regresa a la lección o materia para abrir un examen disponible." actionLabel="Regresar" onAction={() => router.back()} />
      ) : null}

      {data && phase === 'intro' ? (
        <>
          <Card tone="primary" style={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.xl }}>
            <PulsI mood={data.attempts > 0 ? 'motivando' : 'explicando'} size={150} />
            <Txt variant="heading" weight="extrabold" align="center">
              {quiz?.title}
            </Txt>
            <Txt variant="small" color="textMuted" align="center">
              {quiz?.description}
            </Txt>
          </Card>
          <Card style={{ gap: theme.space.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Chip icon="help-circle-outline" label={`${questions.length} preguntas`} tone="primary" />
              <Chip icon="checkmark-done-outline" label={`Aprobar con ${quiz?.pass_score ?? 70}%`} tone="success" />
              <Chip icon="repeat-outline" label="Intentos ilimitados" />
            </View>
            {data.attempts > 0 && data.bestScore !== null ? (
              <InfoNote tone="info" title="Tu mejor calificación" text={`${data.bestScore}% en ${data.attempts} ${data.attempts === 1 ? 'intento' : 'intentos'}. Cada intento te ayuda a detectar temas a reforzar.`} />
            ) : null}
            <InfoNote tone="info" text="Elige una respuesta por pregunta. Al final verás tu calificación, la explicación de cada pregunta y los temas que conviene repasar." />
          </Card>
          <AppButton label="Comenzar examen" icon="play-outline" size="lg" fullWidth onPress={start} disabled={questions.length === 0} />
        </>
      ) : null}

      {data && phase === 'taking' && current ? (
        <View style={{ flex: 1, gap: theme.space.md }}>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="label" color="textMuted">
                Pregunta {index + 1} de {questions.length}
              </Txt>
              <Txt variant="label" color="primary">
                {answeredCount} respondidas
              </Txt>
            </View>
            <ProgressBar percent={((index + 1) / questions.length) * 100} />
          </View>

          <Card style={{ gap: theme.space.sm }}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Chip label={current.type === 'true_false' ? 'Verdadero o falso' : 'Opción múltiple'} tone="primary" />
              <Chip label={`Dificultad ${'●'.repeat(current.difficulty)}${'○'.repeat(3 - current.difficulty)}`} />
            </View>
            <Txt variant="subheading" weight="bold" style={{ lineHeight: Math.round(theme.size.subheading * theme.textScale * 1.45) }}>
              {current.prompt}
            </Txt>
          </Card>

          <View style={{ gap: theme.space.sm }}>
            {current.options.map((option, optIndex) => {
              const isSelected = selected === optIndex;
              return (
                <Pressable
                  key={optIndex}
                  onPress={() => {
                    void tapFeedback('light');
                    setAnswers((prev) => ({ ...prev, [current.id]: optIndex }));
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.space.sm,
                    padding: theme.space.md,
                    borderRadius: theme.radius.lg,
                    borderWidth: 2,
                    borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                    backgroundColor: isSelected ? theme.colors.primarySoft : theme.colors.surface,
                    opacity: pressed ? 0.88 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? theme.colors.primary : theme.colors.surfaceAlt,
                    }}
                  >
                    <Txt variant="small" weight="bold" color={isSelected ? 'onPrimary' : 'textMuted'}>
                      {LETTERS[optIndex] ?? optIndex + 1}
                    </Txt>
                  </View>
                  <Txt variant="body" color="text" style={{ flex: 1 }}>
                    {option}
                  </Txt>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
            <AppButton
              label="Anterior"
              variant="soft"
              icon="chevron-back-outline"
              onPress={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              style={{ flex: 1 }}
            />
            {index < questions.length - 1 ? (
              <AppButton
                label="Siguiente"
                rightIcon="chevron-forward-outline"
                onPress={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                disabled={selected === undefined}
                style={{ flex: 1.4 }}
              />
            ) : (
              <AppButton
                label="Calificar examen"
                icon="checkmark-done-outline"
                onPress={() => void submit()}
                disabled={answeredCount < questions.length}
                loading={submitting}
                style={{ flex: 1.4 }}
              />
            )}
          </View>
          {selected === undefined ? (
            <Txt variant="caption" color="textMuted" align="center" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
              Selecciona una respuesta para continuar.
            </Txt>
          ) : index === questions.length - 1 && answeredCount < questions.length ? (
            <Txt variant="caption" color="textMuted" align="center" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
              Responde todas las preguntas para calificar. Faltan {questions.length - answeredCount}.
            </Txt>
          ) : null}
        </View>
      ) : null}

      {phase === 'result' && submission ? (
        <>
          <Card tone={submission.passed ? 'primary' : 'alt'} style={{ alignItems: 'center', gap: theme.space.xs, paddingVertical: theme.space.lg }}>
            <PulsI mood={submission.passed ? 'celebrando' : 'motivando'} size={140} />
            <Txt variant="display" weight="extrabold">
              {submission.score}%
            </Txt>
            <Txt variant="subheading" weight="bold">
              {submission.correct} de {submission.total} respuestas correctas
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 4 }}>
              <Chip
                icon={submission.passed ? 'checkmark-circle-outline' : 'refresh-circle-outline'}
                label={submission.passed ? `Aprobado (mín. ${submission.passScore}%)` : `No aprobado (mín. ${submission.passScore}%)`}
                tone={submission.passed ? 'success' : 'warning'}
              />
              <Chip icon="sparkles-outline" label={`+${submission.xpAwarded} XP`} tone="gold" />
            </View>
          </Card>

          {submission.weakTopics.length > 0 ? (
            <Card style={{ gap: theme.space.xs }}>
              <Txt variant="subheading" weight="bold">
                Temas para reforzar
              </Txt>
              <Txt variant="small" color="textMuted">
                Revisa estos conceptos en la lección o repásalos con tarjetas antes de tu siguiente intento.
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {submission.weakTopics.map((topic) => (
                  <Chip key={topic.topicId ?? topic.name} icon="alert-circle-outline" label={`${topic.name} (${topic.wrong})`} tone="warning" />
                ))}
              </View>
            </Card>
          ) : (
            <InfoNote tone="success" title="¡Sin errores!" text="Dominas todos los temas de este examen. Sigue con la siguiente lección o materia." />
          )}

          <Txt variant="heading" weight="bold" style={{ marginTop: theme.space.xs }}>
            Revisión de respuestas
          </Txt>
          {submission.results.map((result, qIndex) => (
            <Card key={result.question.id} style={{ gap: theme.space.xs }}>
              <View style={{ flexDirection: 'row', gap: theme.space.xs, alignItems: 'center' }}>
                <IconBadge
                  icon={result.correct ? 'checkmark' : 'close'}
                  size={30}
                  iconSize={16}
                  color={result.correct ? theme.colors.success : theme.colors.danger}
                  bg={result.correct ? theme.colors.successSoft : theme.colors.dangerSoft}
                />
                <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                  Pregunta {qIndex + 1}
                </Txt>
              </View>
              <Txt variant="subheading" weight="semibold">
                {result.question.prompt}
              </Txt>
              {result.question.options.map((option, optIndex) => {
                const isCorrect = optIndex === result.question.correct_index;
                const isChosen = optIndex === result.selectedIndex;
                const isWrongChoice = isChosen && !isCorrect;
                return (
                  <View
                    key={optIndex}
                    style={{
                      flexDirection: 'row',
                      gap: theme.space.xs,
                      alignItems: 'flex-start',
                      padding: theme.space.xs,
                      borderRadius: theme.radius.sm,
                      backgroundColor: isCorrect ? theme.colors.successSoft : isWrongChoice ? theme.colors.dangerSoft : 'transparent',
                    }}
                  >
                    <Ionicons
                      name={isCorrect ? 'checkmark-circle' : isWrongChoice ? 'close-circle' : 'ellipse-outline'}
                      size={16}
                      color={isCorrect ? theme.colors.success : isWrongChoice ? theme.colors.danger : theme.colors.textMuted}
                      style={{ marginTop: 2 }}
                    />
                    <Txt variant="small" color={isCorrect ? 'success' : isWrongChoice ? 'danger' : 'text'} style={{ flex: 1 }}>
                      {LETTERS[optIndex]}. {option}
                      {isWrongChoice ? ' (tu respuesta)' : isCorrect ? ' (correcta)' : ''}
                    </Txt>
                  </View>
                );
              })}
              {result.selectedIndex < 0 ? (
                <Txt variant="small" color="danger">
                  Sin respuesta.
                </Txt>
              ) : null}
              <View style={{ backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radius.sm, padding: theme.space.sm, gap: 2 }}>
                <Txt variant="caption" color="textMuted">
                  Explicación
                </Txt>
                <Txt variant="small" color="text">
                  {result.question.explanation}
                </Txt>
              </View>
            </Card>
          ))}

          <AppButton label="Intentar de nuevo" icon="refresh-outline" size="lg" fullWidth onPress={() => void retry()} />
          <AppButton
            label={data?.lesson ? 'Volver a la lección' : 'Volver a la materia'}
            variant="soft"
            fullWidth
            onPress={() => {
              if (data?.lesson) router.push({ pathname: '/leccion/[id]', params: { id: data.lesson.id } });
              else if (data?.subject) router.push({ pathname: '/materia/[slug]', params: { slug: data.subject.slug } });
              else router.back();
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}
