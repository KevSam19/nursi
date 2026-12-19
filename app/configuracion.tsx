import React, { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { useProfileStore } from '@/stores/useProfile';
import { useSettingsStore, TEXT_SCALE_OPTIONS } from '@/stores/useSettings';
import { ROLE_LABELS, type Role, type ThemeMode } from '@/database/repositories/profile';
import { APP_VERSION, LATEST_SCHEMA_VERSION } from '@/database/schema';
import { CONTENT_VERSION } from '@/database/seed';
import {
  AppButton,
  Card,
  Field,
  InfoNote,
  Screen,
  ScreenHeader,
  SectionTitle,
  Segmented,
  Txt,
  type IoniconName,
} from '@/components/ui';
import { tapFeedback } from '@/utils/haptics';
import { ValidationError } from '@/utils/validation';

const ROLE_OPTIONS: Array<{ label: string; value: Role }> = (Object.keys(ROLE_LABELS) as Role[]).map((role) => ({
  label: ROLE_LABELS[role],
  value: role,
}));

const THEME_OPTIONS: Array<{ label: string; value: ThemeMode }> = [
  { label: 'Claro', value: 'light' },
  { label: 'Oscuro', value: 'dark' },
  { label: 'Automático', value: 'system' },
];

export default function ConfiguracionScreen() {
  const theme = useTheme();
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const updateProfileInfo = useProfileStore((s) => s.updateProfileInfo);

  const themeMode = useSettingsStore((s) => s.themeMode);
  const textScale = useSettingsStore((s) => s.textScale);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const haptics = useSettingsStore((s) => s.haptics);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const setTextScale = useSettingsStore((s) => s.setTextScale);
  const setReduceMotion = useSettingsStore((s) => s.setReduceMotion);
  const setHaptics = useSettingsStore((s) => s.setHaptics);

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [role, setRole] = useState<Role>(profile?.role ?? 'student');
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setRole(profile.role);
  }, [profile?.id, profile?.display_name, profile?.role]);

  const saveProfile = async () => {
    if (!profile || saving) return;
    setSaved(false);
    setProfileError(null);
    const name = displayName.trim();
    if (!name) {
      setProfileError('El nombre no puede quedar vacío.');
      return;
    }
    if (name.length > 40) {
      setProfileError('Usa 40 caracteres o menos para el nombre.');
      return;
    }
    if (name === profile.display_name && role === profile.role) {
      setSaved(true);
      return;
    }
    setSaving(true);
    try {
      await updateProfileInfo({ displayName: name, role });
      void tapFeedback('success');
      setSaved(true);
    } catch (err) {
      setProfileError(err instanceof ValidationError || err instanceof Error ? err.message : 'No se pudo guardar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  const goBackups = useCallback(() => {
    router.push('/respaldos');
  }, [router]);

  const dirty = !!profile && (displayName.trim() !== profile.display_name || role !== profile.role);

  const renderSwitchRow = (
    icon: IoniconName,
    label: string,
    description: string,
    value: boolean,
    onValueChange: (next: boolean) => void,
  ) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.primarySoft,
        }}
      >
        <Ionicons name={icon} size={19} color={theme.colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="body" weight="semibold">
          {label}
        </Txt>
        <Txt variant="small" color="textMuted">
          {description}
        </Txt>
      </View>
      <Switch
        value={value}
        onValueChange={(next) => {
          onValueChange(next);
          if (next) void tapFeedback('light');
        }}
        trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
        thumbColor={theme.colors.surface}
        ios_backgroundColor={theme.colors.border}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <Screen header={<ScreenHeader title="Configuración" subtitle="Tu perfil, apariencia y privacidad" />}>
      <SectionTitle title="Perfil local" subtitle="Solo existe en este teléfono" />
      <Card style={{ gap: theme.space.md }}>
        <Field
          label="Nombre o alias"
          placeholder="¿Cómo te llamamos?"
          value={displayName}
          onChangeText={(text) => {
            setDisplayName(text);
            setProfileError(null);
            setSaved(false);
          }}
          maxLength={40}
          icon="person-outline"
          editable={!!profile && !saving}
        />
        <View style={{ gap: 6 }}>
          <Txt variant="label" color="textMuted">
            Rol
          </Txt>
          <Segmented options={ROLE_OPTIONS} value={role} onChange={(value) => {
            setRole(value);
            setSaved(false);
            setProfileError(null);
          }} />
        </View>
        {profileError ? <InfoNote tone="danger" text={profileError} /> : null}
        {saved && !profileError ? <InfoNote tone="success" text="Perfil actualizado." /> : null}
        <AppButton
          label={saving ? 'Guardando…' : dirty ? 'Guardar cambios' : 'Guardar perfil'}
          icon="checkmark-outline"
          onPress={() => void saveProfile()}
          loading={saving}
          disabled={!profile || saving}
          fullWidth
        />
      </Card>

      <SectionTitle title="Apariencia" subtitle="Se guarda en este dispositivo" />
      <Card style={{ gap: theme.space.md }}>
        <View style={{ gap: 6 }}>
          <Txt variant="label" color="textMuted">
            Tema
          </Txt>
          <Segmented options={THEME_OPTIONS} value={themeMode} onChange={(mode) => void setThemeMode(mode)} />
        </View>
        <View style={{ gap: 6 }}>
          <Txt variant="label" color="textMuted">
            Tamaño del texto
          </Txt>
          <Segmented options={TEXT_SCALE_OPTIONS} value={textScale} onChange={(scale) => void setTextScale(scale)} />
          <Txt variant="small" color="textMuted">
            Ejemplo: así se verá el texto de las lecciones y preguntas en NURSI.
          </Txt>
        </View>
        <View style={{ height: 1, backgroundColor: theme.colors.border }} />
        {renderSwitchRow(
          'walk-outline',
          'Reducir movimiento',
          'Desactiva animaciones de la mascota y transiciones.',
          reduceMotion,
          (value) => void setReduceMotion(value),
        )}
        <View style={{ height: 1, backgroundColor: theme.colors.border }} />
        {renderSwitchRow(
          'phone-portrait-outline',
          'Vibración al tocar',
          'Respuesta háptica breve en botones y celebraciones.',
          haptics,
          (value) => void setHaptics(value),
        )}
      </Card>

      <SectionTitle title="Datos y privacidad" subtitle="Nada sale del teléfono salvo que tú lo compartas" />
      <Card style={{ gap: theme.space.sm }}>
        <InfoNote
          tone="info"
          title="Sin cuentas ni servidores"
          text="NURSI no pide registro, no tiene anuncios, no manda estadísticas de uso ni sincroniza con la nube. Tu avance, apuntes, prácticas, tareas y preferencias viven en una base local cifrada con SQLCipher; la clave se guarda en el almacenamiento seguro del sistema."
        />
        <AppButton
          label="Ir a respaldos"
          icon="shield-checkmark-outline"
          variant="secondary"
          onPress={goBackups}
          fullWidth
        />
      </Card>

      <SectionTitle title="Acerca de NURSI" />
      <Card style={{ gap: theme.space.xs }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="small" color="textMuted">
            Versión de la app
          </Txt>
          <Txt variant="small" weight="semibold">
            {APP_VERSION}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="small" color="textMuted">
            Versión del contenido educativo
          </Txt>
          <Txt variant="small" weight="semibold">
            {CONTENT_VERSION}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="small" color="textMuted">
            Esquema de la base local
          </Txt>
          <Txt variant="small" weight="semibold">
            {LATEST_SCHEMA_VERSION}
          </Txt>
        </View>
        <View style={{ height: 1, backgroundColor: theme.colors.border, marginVertical: theme.space.xxs }} />
        <InfoNote
          tone="warning"
          title="Material educativo"
          text="NURSI apoya tu estudio y repaso. No sustituye protocolos institucionales, guías clínicas vigentes ni el juicio de un profesional. Verifica dosis, presentaciones y contraindicaciones en fuentes oficiales antes de cualquier decisión clínica."
        />
      </Card>
    </Screen>
  );
}
