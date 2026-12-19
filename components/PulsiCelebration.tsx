import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { usePulsiStore } from '@/stores/usePulsi';
import { PulsI } from './PulsI';
import { AppButton, Chip, Txt } from './ui';

/**
 * Celebración global de PULSI: logros, subida de nivel y bienvenida.
 * Se muestra sobre cualquier pantalla y respeta "reducir movimiento".
 */
export function PulsiCelebration() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const current = usePulsiStore((s) => s.current);
  const dismiss = usePulsiStore((s) => s.dismiss);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!current) return;
    anim.setValue(0);
    if (theme.reduceMotion) {
      anim.setValue(1);
      return;
    }
    Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 6, tension: 70 }).start();
  }, [current, anim, theme.reduceMotion]);

  if (!current) return null;
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss} statusBarTranslucent>
      <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
        <Pressable style={styles.dismissLayer} onPress={dismiss} accessibilityRole="button" accessibilityLabel="Cerrar celebración" />
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.xl,
              padding: theme.space.xl,
              marginBottom: insets.bottom,
              opacity: anim,
              transform: [{ scale }],
            },
            theme.shadow.floating,
          ]}
        >
          <PulsI mood={current.mood} size={168} />
          <Txt variant="heading" weight="extrabold" align="center" style={{ marginTop: theme.space.sm }}>
            {current.title}
          </Txt>
          <Txt variant="body" color="textMuted" align="center" style={{ marginTop: theme.space.xs }}>
            {current.message}
          </Txt>
          {current.xp ? (
            <View style={{ marginTop: theme.space.sm }}>
              <Chip label={`+${current.xp} XP`} icon="sparkles-outline" tone="gold" />
            </View>
          ) : null}
          <AppButton label="¡Sigue así!" onPress={dismiss} fullWidth style={{ marginTop: theme.space.lg }} icon="heart-outline" />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dismissLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, alignItems: 'center' },
});
