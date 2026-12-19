import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme';
import { useSettingsStore } from '@/stores/useSettings';
import { useProfileStore } from '@/stores/useProfile';
import { usePulsiStore } from '@/stores/usePulsi';
import type { Role, ThemeMode } from '@/database/repositories/profile';
import { AppButton, Card, Chip, Field, IconBadge, InfoNote, Screen, Txt, type IoniconName } from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { tapFeedback } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';

const STEPS = 4;

const ROLES: Array<{ value: Role; title: string; description: string; icon: IoniconName }> = [
  { value: 'student', title: 'Estudiante', description: 'De enfermería o ciencias de la salud, en formación.', icon: 'school-outline' },
  { value: 'professional', title: 'Profesional', description: 'Ejerzo enfermería en un área clínica o comunitaria.', icon: 'medkit-outline' },
  { value: 'teacher', title: 'Docente', description: 'Enseño, superviso prácticas o acompaño a estudiantes.', icon: 'easel-outline' },
];

const THEME_OPTIONS: Array<{ label: string; value: ThemeMode; icon: IoniconName }> = [
  { label: 'Claro', value: 'light', icon: 'sunny-outline' },
  { label: 'Sistema', value: 'system', icon: 'phone-portrait-outline' },
  { label: 'Oscuro', value: 'dark', icon: 'moon-outline' },
];

export default function OnboardingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const createProfile = useProfileStore((s) => s.createProfile);
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    fade.setValue(0);
    if (theme.reduceMotion) {
      fade.setValue(1);
      return;
    }
    Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [step, fade, theme.reduceMotion]);

  const go = (next: number) => {
    void tapFeedback('light');
    setStep(Math.max(0, Math.min(STEPS - 1, next)));
  };

  const finish = async () => {
    const name = displayName.trim();
    if (!role) {
      setStep(2);
      return;
    }
    if (!name) {
      setNameError('Escribe un nombre o un apodo. Puede ser inventado.');
      return;
    }
    setNameError(null);
    setSubmitError(null);
    setCreating(true);
    try {
      await createProfile({ role, displayName: name, themeMode });
      void tapFeedback('success');
      usePulsiStore.getState().celebrate({
        title: `¡Bienvenido, ${name}!`,
        message: 'PULSI te acompaña: aprende a tu ritmo, practica con casos y cuida tus apuntes. Todo queda solo en este teléfono.',
        mood: 'saludando',
      });
      router.replace('/(tabs)/inicio');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'No se pudo crear tu espacio local.');
    } finally {
      setCreating(false);
    }
  };

  const stepDots = (
    <View style={styles.dotsRow} accessibilityLabel={`Paso ${step + 1} de ${STEPS}`}>
      {Array.from({ length: STEPS }).map((_, index) => (
        <Pressable
          key={index}
          onPress={() => (index < step ? go(index) : undefined)}
          disabled={index > step}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Ir al paso ${index + 1}`}
          style={[
            styles.dot,
            {
              backgroundColor: index === step ? theme.colors.primary : index < step ? theme.colors.accent : theme.colors.border,
              width: index === step ? 26 : 9,
            },
          ]}
        />
      ))}
    </View>
  );

  return (
    <Screen contentStyle={{ gap: theme.space.md, paddingBottom: theme.space.xxl }}>
      <Animated.View style={{ opacity: fade, gap: theme.space.md, flex: 1 }}>
        {step === 0 ? (
          <View style={{ alignItems: 'center', gap: theme.space.sm, paddingTop: theme.space.xl }}>
            <PulsI mood="saludando" size={Math.min(230, 260)} />
            <Txt variant="display" weight="extrabold" align="center" style={{ letterSpacing: 1 }}>
              NURSI
            </Txt>
            <Txt variant="subheading" color="textMuted" align="center">
              Enfermería en tus manos
            </Txt>
            <View style={styles.wrapRow}>
              <Chip icon="cloud-offline-outline" label="100 % sin conexión" tone="primary" />
              <Chip icon="person-outline" label="Sin cuentas ni registros" tone="primary" />
              <Chip icon="lock-closed-outline" label="Datos cifrados en tu teléfono" tone="primary" />
            </View>
            <Txt variant="small" color="textMuted" align="center" style={{ marginTop: theme.space.xs }}>
              Hecha para estudiantes, docentes y profesionales de enfermería en México.
            </Txt>
            <AppButton label="Comenzar" onPress={() => go(1)} icon="arrow-forward-outline" size="lg" fullWidth style={{ marginTop: theme.space.md }} />
            <Txt variant="caption" color="textMuted" align="center" style={{ textTransform: 'none', letterSpacing: 0.2 }}>
              Educativa: no sustituye protocolos ni juicio clínico.
            </Txt>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={{ gap: theme.space.md }}>
            <View style={{ alignItems: 'center' }}>
              <PulsI mood="explicando" size={168} />
            </View>
            <Txt variant="title" align="center">
              Hola, soy PULSI
            </Txt>
            <Txt variant="body" color="textMuted" align="center">
              Tu compañero de estudio y práctica. Te explico, te pregunto y celebramos tus logros.
            </Txt>
            <Card style={{ gap: theme.space.sm }}>
              <FeatureRow icon="cloud-offline-outline" title="Funciona sin internet" text="Lecciones, calculadoras y biblioteca clínica disponibles siempre. Nada se envía a un servidor." />
              <FeatureRow icon="lock-closed-outline" title="Privacidad por diseño" text="Sin cuentas, anuncios ni rastreo. Tu avance, apuntes y prácticas viven cifrados en este teléfono." />
              <FeatureRow icon="medkit-outline" title="Herramientas clínicas" text="Calculadoras de goteo, dosis y escalas, más referencias y cuidado de enfermería." />
            </Card>
            <InfoNote
              tone="warning"
              title="Para aprender y apoyar tu práctica"
              text="El contenido es educativo y está basado en referencias. No sustituye los protocolos de tu institución ni el juicio clínico."
            />
            <AppButton label="Continuar" onPress={() => go(2)} icon="arrow-forward-outline" size="lg" fullWidth />
            <AppButton label="Atrás" onPress={() => go(0)} variant="ghost" fullWidth />
          </View>
        ) : null}

        {step === 2 ? (
          <View style={{ gap: theme.space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <PulsI mood="pensando" size={96} />
              <View style={{ flex: 1 }}>
                <Txt variant="title">¿Cómo te acompaño?</Txt>
                <Txt variant="small" color="textMuted">
                  Esto personaliza tu espacio local; no crea una cuenta.
                </Txt>
              </View>
            </View>
            <View style={{ gap: theme.space.sm }}>
              {ROLES.map((item) => {
                const selected = role === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => {
                      void tapFeedback('light');
                      setRole(item.value);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: theme.space.sm,
                      padding: theme.space.md,
                      borderRadius: theme.radius.lg,
                      backgroundColor: selected ? theme.colors.primarySoft : theme.colors.surface,
                      borderWidth: 2,
                      borderColor: selected ? theme.colors.primary : theme.colors.border,
                    }}
                  >
                    <IconBadge icon={item.icon} size={44} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt variant="subheading" weight="bold">
                        {item.title}
                      </Txt>
                      <Txt variant="small" color="textMuted">
                        {item.description}
                      </Txt>
                    </View>
                    <Txt variant="heading" color={selected ? 'primary' : 'border'}>
                      {selected ? '●' : '○'}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            <Txt variant="label" color="textMuted" style={{ marginTop: theme.space.sm }}>
              Apariencia
            </Txt>
            <View style={{ flexDirection: 'row', gap: theme.space.xs }}>
              {THEME_OPTIONS.map((opt) => {
                const selected = themeMode === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      void tapFeedback('light');
                      void setThemeMode(opt.value);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      gap: 4,
                      paddingVertical: theme.space.sm,
                      borderRadius: theme.radius.md,
                      backgroundColor: selected ? theme.colors.primarySoft : theme.colors.surface,
                      borderWidth: 1.5,
                      borderColor: selected ? theme.colors.primary : theme.colors.border,
                    }}
                  >
                    <Ionicons name={opt.icon} size={20} color={theme.colors.primary} />
                    <Txt variant="small" weight="semibold" color={selected ? 'primary' : 'textMuted'}>
                      {opt.label}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            <AppButton label="Continuar" onPress={() => go(3)} disabled={!role} icon="arrow-forward-outline" size="lg" fullWidth />
            {!role ? (
              <Txt variant="small" color="textMuted" align="center">
                Elige una opción para continuar.
              </Txt>
            ) : null}
            <AppButton label="Atrás" onPress={() => go(1)} variant="ghost" fullWidth />
          </View>
        ) : null}

        {step === 3 ? (
          <View style={{ gap: theme.space.md }}>
            <View style={{ alignItems: 'center' }}>
              <PulsI mood="motivando" size={150} />
            </View>
            <Txt variant="title" align="center">
              ¿Cómo quieres que te salude?
            </Txt>
            <Txt variant="body" color="textMuted" align="center">
              Puede ser tu nombre o un apodo. Solo se muestra dentro de esta app.
            </Txt>
            <Field
              label="Nombre o apodo"
              icon="happy-outline"
              placeholder="Ej. Ana, Enf. López, Michi"
              value={displayName}
              onChangeText={(value) => {
                setDisplayName(value);
                if (nameError) setNameError(null);
              }}
              maxLength={40}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={() => void finish()}
              error={nameError}
              helper="No es una cuenta ni se envía a ningún lado."
            />
            {submitError ? <InfoNote tone="danger" title="No se pudo crear tu espacio" text={submitError} /> : null}
            <AppButton label="Entrar a NURSI" onPress={() => void finish()} icon="heart-outline" size="lg" fullWidth loading={creating} />
            <AppButton label="Atrás" onPress={() => go(2)} variant="ghost" fullWidth disabled={creating} />
          </View>
        ) : null}
      </Animated.View>
      <View style={{ alignItems: 'center', paddingTop: theme.space.xs }}>{step > 0 ? stepDots : null}</View>
    </Screen>
  );
}

function FeatureRow({ icon, title, text }: { icon: IoniconName; title: string; text: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'flex-start' }}>
      <IconBadge icon={icon} size={40} iconSize={20} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="subheading" weight="semibold">
          {title}
        </Txt>
        <Txt variant="small" color="textMuted">
          {text}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dotsRow: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  dot: { height: 9, borderRadius: 5 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
});
