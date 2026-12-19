import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useAsync } from '@/hooks/useAsync';
import { useFocusReload } from '@/hooks/useFocusReload';
import { achievementProgress, getAchievementStats, getDb, listAchievements, type AchievementStats, type EarnedAchievement } from '@/database';
import { Card, Chip, EmptyState, ErrorState, IconBadge, LoadingState, ProgressBar, Screen, ScreenHeader, Txt, type IoniconName } from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { formatDate } from '@/utils/format';

type LogrosData = { achievements: Array<EarnedAchievement & { progress: ReturnType<typeof achievementProgress> }>; stats: AchievementStats };

export default function LogrosScreen() {
  const theme = useTheme();

  const load = useCallback(async (): Promise<LogrosData | null> => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return null;
    const db = await getDb();
    const [achievements, stats] = await Promise.all([listAchievements(db, profile.id), getAchievementStats(db, profile.id)]);
    return { achievements: achievements.map((a) => ({ ...a, progress: achievementProgress(a, stats) })), stats };
  }, []);

  const { data, loading, error, reload } = useAsync(load, [load]);
  const refreshAll = useCallback(() => {
    void reload();
    void useProfileStore.getState().refresh();
  }, [reload]);
  useFocusReload(refreshAll);

  const earned = data?.achievements.filter((a) => a.earned).length ?? 0;
  const total = data?.achievements.length ?? 0;

  return (
    <Screen header={<ScreenHeader title="Logros" subtitle="Tu constancia deja huella" />}>
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}

      {data ? (
        <>
          <Card tone="primary" style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
            <PulsI mood={earned === total && total > 0 ? 'celebrando' : earned > 0 ? 'motivando' : 'feliz'} size={108} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="heading" weight="extrabold">
                {earned} de {total} logros
              </Txt>
              <Txt variant="small" color="textMuted">
                Cada logro premia hábitos reales: estudiar, practicar, escribir y repasar. Al desbloquearlos recibes XP extra.
              </Txt>
              <ProgressBar percent={total > 0 ? (earned / total) * 100 : 0} />
            </View>
          </Card>

          {data.achievements.length === 0 ? (
            <EmptyState icon="trophy-outline" title="Sin logros configurados" message="Vuelve a abrir la app para recargar el contenido." />
          ) : null}

          {data.achievements.map((achievement) => {
            const isEarned = achievement.earned;
            return (
              <Card key={achievement.id} style={{ gap: theme.space.xs, opacity: isEarned ? 1 : 0.92 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                  <IconBadge
                    icon={achievement.icon as IoniconName}
                    size={48}
                    color={isEarned ? theme.colors.gold : theme.colors.textMuted}
                    bg={isEarned ? theme.colors.warningSoft : theme.colors.surfaceAlt}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="subheading" weight="bold">
                      {achievement.title}
                    </Txt>
                    <Txt variant="small" color="textMuted">
                      {achievement.description}
                    </Txt>
                  </View>
                  <Chip label={`+${achievement.xp_reward} XP`} tone="gold" icon="sparkles-outline" />
                </View>
                {isEarned ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <IconBadge icon="checkmark" size={20} iconSize={13} color={theme.colors.success} bg={theme.colors.successSoft} />
                    <Txt variant="small" color="success" weight="semibold">
                      Desbloqueado {achievement.earned_at ? `el ${formatDate(achievement.earned_at)}` : ''}
                    </Txt>
                  </View>
                ) : (
                  <>
                    <ProgressBar percent={achievement.progress.ratio * 100} color={theme.colors.gold} />
                    <Txt variant="caption" color="textMuted" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
                      Progreso: {achievement.progress.value} de {achievement.progress.target}
                    </Txt>
                  </>
                )}
              </Card>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}
