import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useFocusReload } from '@/hooks/useFocusReload';
import { ROLE_LABELS } from '@/database';
import { Card, Chip, IconBadge, ProgressBar, Screen, StatTile, Txt, type IoniconName } from '@/components/ui';
import { NowClock } from '@/components/NowClock';
import { UsageTutorial } from '@/components/UsageTutorial';
import { PulsI } from '@/components/PulsI';
import { formatNumber } from '@/utils/format';
import { levelProgress, titleForLevel } from '@/utils/level';
import { tapFeedback } from '@/utils/haptics';

type MenuItem = { label: string; hint: string; icon: IoniconName; onPress: () => void; tone?: 'primary' | 'gold' | 'success' | 'danger' };

export default function EspacioScreen() {
  const theme = useTheme();
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const overview = useProfileStore((s) => s.overview);
  const refresh = useProfileStore((s) => s.refresh);

  const refreshAll = useCallback(() => {
    void refresh();
  }, [refresh]);
  useFocusReload(refreshAll);
  const [showTutorial, setShowTutorial] = useState(false);

  if (!profile) {
    return (
      <Screen>
        <Card tone="alt">
          <Txt variant="body" color="textMuted">
            Cargando tu espacio…
          </Txt>
        </Card>
      </Screen>
    );
  }

  const progress = levelProgress(profile.xp);
  const sections: Array<{ title: string; items: MenuItem[] }> = [
    {
      title: 'Organización personal',
      items: [
        { label: 'Apuntes', hint: `${overview?.notes ?? 0} ${(overview?.notes ?? 0) === 1 ? 'nota' : 'notas'}`, icon: 'create-outline', onPress: () => router.push('/apuntes'), tone: 'primary' },
        {
          label: 'Prácticas y procedimientos',
          hint: `${formatNumber(overview?.practiceHours ?? 0, 1)} h registradas · ${overview?.practiceLogs ?? 0} ${(overview?.practiceLogs ?? 0) === 1 ? 'registro' : 'registros'}`,
          icon: 'medkit-outline',
          onPress: () => router.push('/practicas'),
          tone: 'success',
        },
        {
          label: 'Tareas',
          hint: `${overview?.tasksPending ?? 0} ${(overview?.tasksPending ?? 0) === 1 ? 'pendiente' : 'pendientes'}`,
          icon: 'checkbox-outline',
          onPress: () => router.push('/tareas'),
          tone: 'gold',
        },
        { label: 'Favoritos', hint: `${overview?.favorites ?? 0} guardados`, icon: 'star-outline', onPress: () => router.push('/favoritos'), tone: 'gold' },
      ],
    },
    {
      title: 'Progreso y datos',
      items: [
        {
          label: 'Logros',
          hint: `${overview?.achievementsEarned ?? 0} de ${overview?.achievementsTotal ?? 12} desbloqueados`,
          icon: 'trophy-outline',
          onPress: () => router.push('/logros'),
          tone: 'gold',
        },
        {
          label: 'Respaldos y transferencia',
          hint: 'Respaldo local cifrado, exportar o restaurar',
          icon: 'shield-checkmark-outline',
          onPress: () => router.push('/respaldos'),
          tone: 'primary',
        },
        { label: 'Configuración', hint: 'Perfil, tema, texto y privacidad', icon: 'settings-outline', onPress: () => router.push('/configuracion'), tone: 'primary' },
      ],
    },
    {
      title: 'Ayuda',
      items: [
        { label: 'Tutorial de uso', hint: 'Recorrido paso a paso por NURSI', icon: 'school-outline', onPress: () => setShowTutorial(true), tone: 'primary' },
      ],
    },
  ];

  return (
    <Screen>
      <Card tone="primary" style={{ gap: theme.space.sm, padding: theme.space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          <PulsI mood="feliz" size={104} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="title" weight="extrabold" numberOfLines={1}>
              {profile.display_name || 'Mi espacio'}
            </Txt>
            <Txt variant="small" color="textMuted">
              {ROLE_LABELS[profile.role]} · Nivel {progress.level}
            </Txt>
            <Chip icon="ribbon-outline" label={titleForLevel(progress.level)} tone="primary" />
          </View>
        </View>
        <ProgressBar percent={progress.percent} height={10} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="small" color="textMuted">
            {profile.xp} XP
          </Txt>
          <Txt variant="small" color="textMuted">
            {progress.remaining > 0 ? `Faltan ${progress.remaining} XP para nivel ${progress.level + 1}` : 'Nivel máximo'}
          </Txt>
        </View>
      </Card>

      <NowClock style={{ marginTop: theme.space.xs }} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
        <StatTile icon="flame-outline" label="Racha" value={`${profile.streak_days}`} hint={profile.streak_days === 1 ? 'día activo' : 'días activos'} tone="gold" />
        <StatTile icon="trophy-outline" label="Logros" value={`${overview?.achievementsEarned ?? 0}/${overview?.achievementsTotal ?? 12}`} hint="desbloqueados" tone="success" />
        <StatTile icon="time-outline" label="Práctica" value={`${formatNumber(overview?.practiceHours ?? 0, 1)} h`} hint={`${overview?.practiceLogs ?? 0} registros`} />
        <StatTile icon="create-outline" label="Apuntes" value={`${overview?.notes ?? 0}`} hint="notas propias" tone="danger" />
      </View>

      {sections.map((section) => (
        <View key={section.title} style={{ gap: theme.space.sm }}>
          <Txt variant="heading" weight="bold" style={{ marginTop: theme.space.xs }}>
            {section.title}
          </Txt>
          <Card padding="xs" style={{ paddingVertical: 4, gap: 0 }}>
            {section.items.map((item, index) => {
              const color =
                item.tone === 'gold' ? theme.colors.gold : item.tone === 'success' ? theme.colors.success : item.tone === 'danger' ? theme.colors.danger : theme.colors.primary;
              const bg =
                item.tone === 'gold'
                  ? theme.colors.warningSoft
                  : item.tone === 'success'
                    ? theme.colors.successSoft
                    : item.tone === 'danger'
                      ? theme.colors.dangerSoft
                      : theme.colors.primarySoft;
              return (
                <View key={item.label}>
                  <Card
                    onPress={() => {
                      void tapFeedback('light');
                      item.onPress();
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.sm, backgroundColor: 'transparent', borderWidth: 0, shadowOpacity: 0, elevation: 0, borderColor: 'transparent' }}
                  >
                    <IconBadge icon={item.icon} size={40} iconSize={20} color={color} bg={bg} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <Txt variant="subheading" weight="semibold">
                        {item.label}
                      </Txt>
                      <Txt variant="small" color="textMuted" numberOfLines={1}>
                        {item.hint}
                      </Txt>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
                  </Card>
                  {index < section.items.length - 1 ? <View style={{ height: 1, backgroundColor: theme.colors.border, marginLeft: 56 }} /> : null}
                </View>
              );
            })}
          </Card>
        </View>
      ))}

      <Card tone="alt" style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'center' }}>
        <IconBadge icon="lock-closed-outline" size={40} />
        <Txt variant="small" color="textMuted" style={{ flex: 1 }}>
          NURSI no tiene cuentas ni servidores: tu perfil, apuntes y avances están cifrados con SQLCipher solo en este teléfono. Crea respaldos para no perderlos.
        </Txt>
      </Card>

      <UsageTutorial visible={showTutorial} onClose={() => setShowTutorial(false)} />
    </Screen>
  );
}
