import React, { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import {
  getContinueLearning,
  getDb,
  getWeeklyActivity,
  listFlashcards,
  listSubjects,
  type DayActivity,
  type SubjectSummary,
} from '@/database';
import {
  AppButton,
  Card,
  Chip,
  ErrorState,
  IconBadge,
  LoadingState,
  ProgressBar,
  Screen,
  SectionTitle,
  StatTile,
  Txt,
  type IoniconName,
} from '@/components/ui';
import { NowClock } from '@/components/NowClock';
import { PulsI } from '@/components/PulsI';
import { formatNumber, greetingForHour, relativeDay } from '@/utils/format';
import { levelProgress, titleForLevel } from '@/utils/level';
import type { PulsiMood } from '@/stores/usePulsi';
import { tapFeedback } from '@/utils/haptics';

type HomeData = {
  cont: Awaited<ReturnType<typeof getContinueLearning>>;
  week: DayActivity[];
  dueCards: number;
  subjects: SubjectSummary[];
};

const TIPS = [
  'Antes de administrar un medicamento, verifica los cinco correctos: paciente, medicamento, dosis, vía y hora.',
  'En cada cálculo escribe primero las unidades y al final revisa que el resultado tenga sentido clínico.',
  'Explica el procedimiento en voz alta como si enseñaras: detectarás los pasos que aún no dominas.',
  'Registra tus prácticas y lo que aprendiste de cada una. Escribir convierte la experiencia en criterio.',
];

export default function InicioScreen() {
  const theme = useTheme();
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const overview = useProfileStore((s) => s.overview);

  const load = useCallback(async (): Promise<HomeData | null> => {
    const current = useProfileStore.getState().profile;
    if (!current) return null;
    const db = await getDb();
    const [cont, week, cards, subjects] = await Promise.all([
      getContinueLearning(db, current.id),
      getWeeklyActivity(db, current.id),
      listFlashcards(db, current.id, { dueOnly: true }),
      listSubjects(db, current.id),
    ]);
    return { cont, week, dueCards: cards.length, subjects };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);

  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  if (!profile) {
    return (
      <Screen>
        <LoadingState label="Preparando tu espacio…" />
      </Screen>
    );
  }

  const hour = new Date().getHours();
  const progress = levelProgress(profile.xp);
  const streak = profile.streak_days;
  const mood: PulsiMood = streak >= 7 ? 'motivando' : hour >= 21 || hour < 6 ? 'descansando' : streak > 0 ? 'feliz' : 'saludando';
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000);
  const tip = TIPS[dayOfYear % TIPS.length] ?? TIPS[0]!;

  const nextLesson = data?.subjects.find((s) => s.completed_count < s.lesson_count);
  const week = data?.week ?? [];
  const weekScore = (day: DayActivity) => day.lessons * 1 + day.cards * 0.15 + day.attempts * 0.5 + day.practiceHours * 0.5;
  const maxWeek = Math.max(1, ...week.map(weekScore));

  const quickActions: Array<{ label: string; hint: string; icon: IoniconName; onPress: () => void; tone: 'primary' | 'gold' | 'success' | 'danger' }> = [
    { label: 'Calculadoras', hint: 'Goteo, dosis y escalas', icon: 'calculator-outline', onPress: () => router.push('/(tabs)/herramientas'), tone: 'primary' },
    { label: 'Repasar tarjetas', hint: data?.dueCards ? `${data.dueCards} pendientes` : 'Memoria activa', icon: 'layers-outline', onPress: () => router.push('/tarjetas'), tone: 'gold' },
    { label: 'Mis apuntes', hint: 'Notas propias', icon: 'create-outline', onPress: () => router.push('/apuntes'), tone: 'success' },
    { label: 'Buscar', hint: 'Todo tu contenido', icon: 'search-outline', onPress: () => router.push('/buscar'), tone: 'danger' },
  ];

  return (
    <Screen>
      {/* Encabezado */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 4 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="caption" color="primary">NURSI · TU ESPACIO DE ENFERMERÍA</Txt>
          <Txt variant="title">{greetingForHour(hour)},</Txt>
          <Txt variant="heading" weight="extrabold" numberOfLines={1}>{profile.display_name || 'colega'} 👋</Txt>
          <NowClock />
        </View>
        <View style={{ width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primarySoft, borderWidth: 1, borderColor: theme.colors.border }}>
          <Txt variant="subheading" weight="extrabold" color="primary">N</Txt>
        </View>
      </View>

      {/* Panel principal rediseñado */}
      <View style={{ overflow: 'hidden', borderRadius: 28, backgroundColor: theme.mode === 'dark' ? '#0B303A' : '#0B3B4A', padding: 18, ...theme.shadow.floating }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 210, height: 210, borderRadius: 105, right: -70, top: -92, backgroundColor: '#1B7775', opacity: 0.36 }} />
        <View pointerEvents="none" style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, right: 55, bottom: -105, backgroundColor: '#2EC4B6', opacity: 0.16 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1, gap: 5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#5EE3D6' }} />
              <Txt variant="caption" color="#A9EDE5">TU PROGRESO</Txt>
            </View>
            <Txt variant="heading" weight="extrabold" color="#FFFFFF">Nivel {progress.level}</Txt>
            <Txt variant="small" color="#B9D8DD">{titleForLevel(progress.level)}</Txt>
            <View style={{ marginTop: 8, gap: 7 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt variant="caption" color="#D7F3F1">EXPERIENCIA</Txt>
                <Txt variant="caption" weight="bold" color="#FFFFFF">{profile.xp} XP</Txt>
              </View>
              <View style={{ height: 9, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${progress.percent}%`, borderRadius: 9, backgroundColor: '#5EE3D6' }} />
              </View>
              <Txt variant="caption" color="#B9D8DD">
                {progress.remaining > 0 ? `${progress.remaining} XP para el nivel ${progress.level + 1}` : '¡Nivel máximo alcanzado!'}
              </Txt>
            </View>
          </View>
          <PulsI mood={mood} size={126} />
        </View>
        <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.16)', marginVertical: 14 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 30, backgroundColor: 'rgba(244,183,64,0.16)' }}>
            <Txt variant="small" color="#FFD47A">🔥 Racha: {streak} {streak === 1 ? 'día' : 'días'}</Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 30, backgroundColor: 'rgba(94,227,214,0.15)' }}>
            <Txt variant="small" color="#BDF5EE">🏆 {overview?.achievementsEarned ?? 0}/{overview?.achievementsTotal ?? 12} logros</Txt>
          </View>
        </View>
      </View>

      {loading && !data ? <LoadingState label="Cargando tu día…" /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <>
          {/* Continuar */}
          <SectionTitle title="Continúa donde ibas" />
          {data.cont ? (
            <Card onPress={() => router.push({ pathname: '/leccion/[id]', params: { id: data.cont!.lesson_id } })} style={{ gap: theme.space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                <IconBadge icon="play-outline" size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="caption" color="textMuted">
                    {data.cont.subject_title} · {relativeDay(data.cont.updated_at)}
                  </Txt>
                  <Txt variant="subheading" weight="bold" numberOfLines={2}>
                    {data.cont.lesson_title}
                  </Txt>
                </View>
              </View>
              <ProgressBar percent={data.cont.progress} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt variant="small" color="textMuted">
                  {data.cont.progress}% de la lección
                </Txt>
                <Txt variant="small" weight="bold" color="primary">
                  Seguir →
                </Txt>
              </View>
            </Card>
          ) : nextLesson ? (
            <Card style={{ gap: theme.space.sm }}>
              <View style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'center' }}>
                <IconBadge icon="book-outline" size={44} color={nextLesson.color} bg={theme.colors.surfaceAlt} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="caption" color="textMuted">
                    Siguiente materia
                  </Txt>
                  <Txt variant="subheading" weight="bold">
                    {nextLesson.title}
                  </Txt>
                </View>
              </View>
              <Txt variant="small" color="textMuted">
                {nextLesson.description}
              </Txt>
              <AppButton
                label="Empezar a aprender"
                icon="school-outline"
                onPress={() => router.push({ pathname: '/materia/[slug]', params: { slug: nextLesson.slug } })}
                size="sm"
              />
            </Card>
          ) : (
            <Card tone="alt">
              <Txt variant="subheading" weight="bold">
                ¡Completaste todas las lecciones disponibles!
              </Txt>
              <Txt variant="small" color="textMuted" style={{ marginTop: 4 }}>
                Repasa con tarjetas, practica en las calculadoras o revisa la biblioteca clínica.
              </Txt>
            </Card>
          )}

          {/* Accesos rápidos */}
          <SectionTitle title="Accesos rápidos" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
            {quickActions.map((action) => {
              const toneColor =
                action.tone === 'gold' ? theme.colors.gold : action.tone === 'success' ? theme.colors.success : action.tone === 'danger' ? theme.colors.danger : theme.colors.primary;
              const toneBg =
                action.tone === 'gold'
                  ? theme.colors.warningSoft
                  : action.tone === 'success'
                    ? theme.colors.successSoft
                    : action.tone === 'danger'
                      ? theme.colors.dangerSoft
                      : theme.colors.primarySoft;
              return (
                <Pressable
                  key={action.label}
                  onPress={() => {
                    void tapFeedback('light');
                    action.onPress();
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    width: '47.8%',
                    flexGrow: 1,
                    flexBasis: 150,
                    gap: 8,
                    padding: theme.space.md,
                    borderRadius: theme.radius.lg,
                    backgroundColor: theme.colors.surface,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    opacity: pressed ? 0.85 : 1,
                    ...theme.shadow.card,
                  })}
                >
                  <IconBadge icon={action.icon} color={toneColor} bg={toneBg} size={40} iconSize={20} />
                  <Txt variant="subheading" weight="bold" numberOfLines={1}>
                    {action.label}
                  </Txt>
                  <Txt variant="small" color="textMuted" numberOfLines={1}>
                    {action.hint}
                  </Txt>
                </Pressable>
              );
            })}
          </View>

          {/* Estadísticas */}
          <SectionTitle title="Tu resumen" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
            <StatTile icon="time-outline" label="Horas de práctica" value={formatNumber(overview?.practiceHours ?? 0, 1)} hint={`${overview?.practiceLogs ?? 0} registros`} />
            <StatTile icon="flame-outline" label="Racha actual" value={`${streak}`} hint={streak === 1 ? 'día seguido' : 'días seguidos'} tone="gold" />
            <StatTile icon="layers-outline" label="Tarjetas por repasar" value={`${data.dueCards}`} hint="Memoria activa" tone="success" />
          </View>

          {/* Actividad semanal */}
          <SectionTitle title="Actividad de los últimos 7 días" subtitle="Lecciones, exámenes, tarjetas y prácticas" />
          <Card style={{ gap: theme.space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 110, gap: 6 }}>
              {week.map((day) => {
                const score = weekScore(day);
                const height = day.active ? Math.max(14, Math.round((score / maxWeek) * 86)) : 6;
                return (
                  <View key={day.day} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                    <View
                      style={{
                        width: '100%',
                        maxWidth: 26,
                        height,
                        borderRadius: 8,
                        backgroundColor: day.active ? theme.colors.primary : theme.colors.surfaceAlt,
                      }}
                    />
                    <Txt variant="caption" color="textMuted">
                      {day.label}
                    </Txt>
                  </View>
                );
              })}
            </View>
            <Txt variant="small" color="textMuted">
              {week.some((d) => d.active)
                ? 'Cada barra resume tu actividad del día. ¡Mantén el pulso!'
                : 'Aún no registras actividad esta semana. Empieza con una lección o una tarjeta.'}
            </Txt>
          </Card>

          {/* Tip de PULSI */}
          <Card tone="alt" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
            <PulsI mood="explicando" size={84} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="label" color="textMuted">
                Consejo de PULSI
              </Txt>
              <Txt variant="small" color="text">
                {tip}
              </Txt>
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
