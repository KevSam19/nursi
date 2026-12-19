import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { AppButton, Card, IconBadge, Txt, type IoniconName } from '@/components/ui';
import { PulsI } from '@/components/PulsI';
import { tapFeedback } from '@/utils/haptics';
import { Ionicons } from '@expo/vector-icons';

type TutorialStep = {
  icon: IoniconName;
  title: string;
  subtitle: string;
};

const STEPS: TutorialStep[] = [
  {
    icon: 'home-outline',
    title: 'Inicio',
    subtitle: 'Tu resumen del día: saludo personalizado, nivel y XP, racha, tarjetas pendientes y accesos rápidos a calculadoras, tarjetas y búsqueda.',
  },
  {
    icon: 'school-outline',
    title: 'Aprender',
    subtitle: 'Materias y lecciones con progreso. Exámenes para autoevaluación. Tarjetas de memoria (spaced repetition) listas para repasar hoy.',
  },
  {
    icon: 'calculator-outline',
    title: 'Herramientas',
    subtitle: 'Calculadoras clínicas: goteo intravenoso, dosis por peso, escalas (Glasgow, APGAR, Wells, etc.). Todo funciona sin internet.',
  },
  {
    icon: 'library-outline',
    title: 'Biblioteca',
    subtitle: 'Referencias clínicas: medicamentos, enfermedades, procedimientos y escalas de valoración. Búsqueda global integrada.',
  },
  {
    icon: 'person-circle-outline',
    title: 'Mi espacio',
    subtitle: 'Tus apuntes personales, registro de prácticas y procedimientos, tareas, favoritos, logros, respaldos cifrados y configuración.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Lo esencial',
    subtitle: '100 % sin conexión · Sin cuentas ni servidores · Datos cifrados con SQLCipher solo en tu teléfono · Respaldo y restauración locales.',
  },
];

type UsageTutorialProps = {
  visible: boolean;
  onClose: () => void;
};

export function UsageTutorial({ visible, onClose }: UsageTutorialProps) {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(80)).current;
  const reduceMotion = theme.reduceMotion;

  useEffect(() => {
    if (visible) {
      setStep(0);
      fade.setValue(0);
      translateY.setValue(80);
      if (reduceMotion) {
        fade.setValue(1);
        translateY.setValue(0);
      } else {
        Animated.parallel([
          Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
          Animated.timing(translateY, { toValue: 0, duration: 280, useNativeDriver: true, easing: Animated.Easing.out(Animated.Easing.cubic) }),
        ]).start();
      }
    }
  }, [visible, fade, translateY, reduceMotion]);

  const goNext = () => {
    void tapFeedback('light');
    if (step < STEPS.length - 1) setStep((s) => s + 1);
    else onClose();
  };

  const goPrev = () => {
    void tapFeedback('light');
    if (step > 0) setStep((s) => s - 1);
  };

  if (!visible) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <Animated.View
      style={[
        styles.overlay,
        { backgroundColor: theme.colors.overlay },
        { opacity: fade },
        { transform: [{ translateY }] },
      ]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <Pressable onPress={onClose} style={styles.overlay} hitSlop={0} accessibilityHidden />
      <SafeAreaView edges={['bottom']} style={styles.container}>
        <Card style={styles.card} tone="primary">
          <View style={styles.headerRow}>
            <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <PulsI mood="explicando" size={84} />
              <Txt variant="title" weight="extrabold" align="center">
                Tutorial de uso
              </Txt>
              <Txt variant="small" color="textMuted" align="center">
                Paso {step + 1} de {STEPS.length}
              </Txt>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Cerrar tutorial"
              style={styles.closeBtn}
            >
              <Ionicons name="close-outline" size={24} color={theme.colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.content}>
            <IconBadge icon={current.icon} size={56} iconSize={28} />
            <Txt variant="subheading" weight="bold" align="center">
              {current.title}
            </Txt>
            <Txt variant="body" color="text" align="center" style={{ lineHeight: 22 }}>
              {current.subtitle}
            </Txt>
          </View>

          <View style={styles.dotsRow}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  {
                    backgroundColor: i === step ? theme.colors.primary : theme.colors.border,
                    width: i === step ? 24 : 8,
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.buttons}>
            {step > 0 && (
              <AppButton
                label="Anterior"
                onPress={goPrev}
                variant="ghost"
                size="md"
                icon="chevron-back-outline"
              />
            )}
            <AppButton
              label={isLast ? '¡Entendido!' : 'Siguiente'}
              onPress={goNext}
              icon={isLast ? 'checkmark-outline' : 'chevron-forward-outline'}
              size="md"
              fullWidth={!step}
            />
          </View>
        </Card>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    padding: 16,
  },
  container: { width: '100%' },
  card: { maxHeight: '85%', borderRadius: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  closeBtn: { padding: 4 },
  content: { alignItems: 'center', gap: 10, marginVertical: 8 },
  dotsRow: { flexDirection: 'row', gap: 4, justifyContent: 'center', marginVertical: 10 },
  dot: { height: 8, borderRadius: 4 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
});