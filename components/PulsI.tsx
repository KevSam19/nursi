import React, { useEffect, useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import type { PulsiMood } from '@/stores/usePulsi';

export type PulsIProps = {
  mood?: PulsiMood;
  size?: number;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
};

const INK = '#0B2B35';
const TEAL = '#0E8C86';
const SHELL = '#F0FDFB';
const ACCENT = '#5EE3D6';
const CHEEK = '#FF8FA3';
const NECK = '#BFEFE8';

function Eyes({ mood }: { mood: PulsiMood }) {
  switch (mood) {
    case 'saludando':
    case 'celebrando':
      return (
        <G stroke={ACCENT} strokeWidth={5} strokeLinecap="round" fill="none">
          <Path d={mood === 'celebrando' ? 'M 71 77 L 81 66 L 91 77' : 'M 71 76 Q 81 65 91 76'} />
          <Path d={mood === 'celebrando' ? 'M 109 77 L 119 66 L 129 77' : 'M 109 76 Q 119 65 129 76'} />
        </G>
      );
    case 'pensando':
      return (
        <G>
          <Ellipse cx={85} cy={68} rx={6.5} ry={7.5} fill={ACCENT} />
          <Ellipse cx={123} cy={68} rx={6.5} ry={7.5} fill={ACCENT} />
          <G stroke={ACCENT} strokeWidth={3.5} strokeLinecap="round" fill="none">
            <Path d="M 71 55 L 89 52" />
            <Path d="M 130 55 L 112 52" />
          </G>
        </G>
      );
    case 'explicando':
      return (
        <G>
          <Ellipse cx={81} cy={72} rx={7.5} ry={9} fill={ACCENT} />
          <Ellipse cx={119} cy={72} rx={7.5} ry={9} fill={ACCENT} />
          <Circle cx={83} cy={69} r={2} fill="#FFFFFF" opacity={0.85} />
          <Circle cx={121} cy={69} r={2} fill="#FFFFFF" opacity={0.85} />
        </G>
      );
    case 'sorprendido':
      return (
        <G>
          <Ellipse cx={80} cy={71} rx={10} ry={12} fill={ACCENT} />
          <Ellipse cx={120} cy={71} rx={10} ry={12} fill={ACCENT} />
          <Circle cx={83} cy={67} r={2.6} fill="#FFFFFF" opacity={0.9} />
          <Circle cx={123} cy={67} r={2.6} fill="#FFFFFF" opacity={0.9} />
        </G>
      );
    case 'confundido':
      return (
        <G>
          <Ellipse cx={80} cy={72} rx={7.5} ry={9} fill={ACCENT} />
          <Circle cx={121} cy={72} r={4.5} fill={ACCENT} />
          <G stroke={ACCENT} strokeWidth={3.5} strokeLinecap="round" fill="none">
            <Path d="M 70 56 L 88 54" />
            <Path d="M 114 53 Q 122 48 130 55" />
          </G>
        </G>
      );
    case 'estudiando':
      return (
        <G>
          <Ellipse cx={80} cy={80} rx={6.5} ry={6.5} fill={ACCENT} />
          <Ellipse cx={120} cy={80} rx={6.5} ry={6.5} fill={ACCENT} />
          <G stroke={ACCENT} strokeWidth={3} fill="none" opacity={0.9}>
            <Circle cx={80} cy={77} r={14} />
            <Circle cx={120} cy={77} r={14} />
            <Line x1={94} y1={77} x2={106} y2={77} />
            <Line x1={66} y1={77} x2={58} y2={73} />
            <Line x1={134} y1={77} x2={142} y2={73} />
          </G>
        </G>
      );
    case 'descansando':
      return (
        <G stroke={ACCENT} strokeWidth={4.5} strokeLinecap="round" fill="none">
          <Path d="M 71 73 Q 81 81 91 73" />
          <Path d="M 109 73 Q 119 81 129 73" />
        </G>
      );
    case 'motivando':
      return (
        <G>
          <Ellipse cx={81} cy={73} rx={7.5} ry={8.5} fill={ACCENT} />
          <Ellipse cx={119} cy={73} rx={7.5} ry={8.5} fill={ACCENT} />
          <Circle cx={83} cy={70} r={2} fill="#FFFFFF" opacity={0.85} />
          <Circle cx={121} cy={70} r={2} fill="#FFFFFF" opacity={0.85} />
          <G stroke={ACCENT} strokeWidth={4} strokeLinecap="round">
            <Line x1={69} y1={59} x2={90} y2={66} />
            <Line x1={131} y1={59} x2={110} y2={66} />
          </G>
        </G>
      );
    case 'feliz':
    default:
      return (
        <G>
          <Ellipse cx={81} cy={72} rx={7.5} ry={9} fill={ACCENT} />
          <Ellipse cx={119} cy={72} rx={7.5} ry={9} fill={ACCENT} />
          <Circle cx={83} cy={69} r={2} fill="#FFFFFF" opacity={0.85} />
          <Circle cx={121} cy={69} r={2} fill="#FFFFFF" opacity={0.85} />
        </G>
      );
  }
}

function Mouth({ mood }: { mood: PulsiMood }) {
  switch (mood) {
    case 'saludando':
      return <Path d="M 84 88 Q 100 106 116 88 Z" fill={ACCENT} />;
    case 'celebrando':
      return (
        <G>
          <Path d="M 82 86 Q 100 108 118 86 Z" fill={ACCENT} />
          <Path d="M 90 100 Q 100 108 110 100 Q 100 95 90 100 Z" fill="#FF8FA3" />
        </G>
      );
    case 'pensando':
      return <Path d="M 92 95 Q 100 92 109 95" stroke={ACCENT} strokeWidth={4.5} strokeLinecap="round" fill="none" />;
    case 'explicando':
      return <Path d="M 88 88 Q 100 94 112 88 Q 100 105 88 88 Z" fill={ACCENT} />;
    case 'sorprendido':
      return <Circle cx={100} cy={94} r={7} fill="none" stroke={ACCENT} strokeWidth={4.5} />;
    case 'confundido':
      return <Path d="M 86 95 Q 92 89 98 95 T 112 95" stroke={ACCENT} strokeWidth={4.5} strokeLinecap="round" fill="none" />;
    case 'estudiando':
      return <Path d="M 94 95 Q 100 99 106 95" stroke={ACCENT} strokeWidth={4.5} strokeLinecap="round" fill="none" />;
    case 'descansando':
      return <Path d="M 92 95 Q 100 101 108 95" stroke={ACCENT} strokeWidth={4.5} strokeLinecap="round" fill="none" />;
    case 'motivando':
      return <Path d="M 85 89 Q 100 104 115 89" stroke={ACCENT} strokeWidth={5} strokeLinecap="round" fill="none" />;
    case 'feliz':
    default:
      return <Path d="M 84 90 Q 100 104 116 90" stroke={ACCENT} strokeWidth={5} strokeLinecap="round" fill="none" />;
  }
}

/** Brazos según la expresión. Cada brazo es una manga redondeada + mano. */
function Arms({ mood }: { mood: PulsiMood }) {
  const down = (
    <G>
      <Rect x={26} y={148} width={30} height={16} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      <Circle cx={24} cy={156} r={10} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      <Rect x={144} y={148} width={30} height={16} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      <Circle cx={176} cy={156} r={10} fill={SHELL} stroke={TEAL} strokeWidth={4} />
    </G>
  );
  if (mood === 'feliz' || mood === 'estudiando' || mood === 'descansando' || mood === 'confundido') return down;
  if (mood === 'saludando') {
    return (
      <G>
        <Rect x={26} y={148} width={30} height={16} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Circle cx={24} cy={156} r={10} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Rect x={152} y={112} width={16} height={42} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Circle cx={160} cy={106} r={11} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <G stroke={TEAL} strokeWidth={3} strokeLinecap="round">
          <Line x1={152} y1={100} x2={147} y2={93} />
          <Line x1={160} y1={97} x2={160} y2={89} />
          <Line x1={168} y1={100} x2={173} y2={93} />
        </G>
      </G>
    );
  }
  if (mood === 'celebrando' || mood === 'motivando') {
    return (
      <G>
        <Rect x={28} y={112} width={16} height={42} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Circle cx={36} cy={106} r={11} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Rect x={156} y={112} width={16} height={42} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Circle cx={164} cy={106} r={11} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      </G>
    );
  }
  if (mood === 'explicando') {
    return (
      <G>
        <Rect x={26} y={148} width={30} height={16} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Circle cx={24} cy={156} r={10} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Rect x={144} y={140} width={40} height={16} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
        <Circle cx={186} cy={148} r={10} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      </G>
    );
  }
  // pensando: mano derecha cerca del mentón
  return (
    <G>
      <Rect x={26} y={148} width={30} height={16} rx={8} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      <Circle cx={24} cy={156} r={10} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      <Rect x={142} y={120} width={15} height={36} rx={7.5} fill={SHELL} stroke={TEAL} strokeWidth={4} />
      <Circle cx={149} cy={116} r={9.5} fill={SHELL} stroke={TEAL} strokeWidth={4} />
    </G>
  );
}

function Extra({ mood }: { mood: PulsiMood }) {
  switch (mood) {
    case 'confundido':
      return (
        <Path d="M 158 22 Q 158 12 168 12 Q 178 12 178 22 Q 178 28 170 31 L 170 37" stroke="#F4B740" strokeWidth={6} strokeLinecap="round" fill="none" />
      );
    case 'motivando':
      return (
        <G fill="#F4B740">
          <Path d="M 172 16 Q 184 18 180 34 Q 172 28 164 34 Q 160 20 172 16 Z" />
        </G>
      );
    case 'celebrando':
      return (
        <G fill="#F4B740">
          <Path d="M 22 34 L 26 22 L 30 34 L 42 38 L 30 42 L 26 54 L 22 42 L 10 38 Z" />
          <Path d="M 176 18 L 179 9 L 182 18 L 191 21 L 182 24 L 179 33 L 176 24 L 167 21 Z" />
        </G>
      );
    default:
      return null;
  }
}

/**
 * PULSI: mascota de NURSI. Robot enfermero dibujado con SVG (sin dependencias
 * externas de animación) que expresa 10 estados de ánimo. Las animaciones
 * (flotar, inclinarse, latir) respetan la preferencia "reducir movimiento".
 */
export function PulsI({ mood = 'feliz', size = 180, animated = true, style }: PulsIProps) {
  const theme = useTheme();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const motion = animated && !theme.reduceMotion;
  const bob = useSharedValue(0);
  const tilt = useSharedValue(0);
  const pulse = useSharedValue(1);
  const float = useSharedValue(0);
  const aura = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(bob);
    cancelAnimation(tilt);
    cancelAnimation(pulse);
    cancelAnimation(float);
    cancelAnimation(aura);
    bob.value = 0;
    tilt.value = 0;
    pulse.value = 1;
    float.value = 0;
    aura.value = 0;
    if (!motion) return;

    aura.value = withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }), -1, true);

    const slow = mood === 'descansando' || mood === 'estudiando';
    bob.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: slow ? 2200 : 1400, easing: Easing.inOut(Easing.sin) }),
        withTiming(4, { duration: slow ? 2200 : 1400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
    if (mood === 'saludando' || mood === 'celebrando' || mood === 'motivando') {
      tilt.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: mood === 'celebrando' ? 280 : 520, easing: Easing.inOut(Easing.sin) }),
          withTiming(4, { duration: mood === 'celebrando' ? 280 : 520, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    }
    if (mood === 'celebrando' || mood === 'sorprendido') {
      pulse.value = withRepeat(withSequence(withTiming(1.045, { duration: 380 }), withTiming(1, { duration: 380 })), -1, true);
    }
    if (mood === 'descansando' || mood === 'pensando' || mood === 'celebrando' || mood === 'motivando') {
      float.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true);
    }
  }, [mood, motion, bob, tilt, pulse, float, aura]);

  const robotStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value }, { rotate: `${tilt.value}deg` }, { scale: pulse.value }],
  }));
  const floatStyle = useAnimatedStyle(() => ({
    opacity: float.value * 0.9 + 0.1,
    transform: [{ translateY: -float.value * 10 }, { translateX: float.value * 4 }],
  }));
  const auraStyle = useAnimatedStyle(() => ({
    opacity: 0.18 + aura.value * 0.18,
    transform: [{ scale: 0.92 + aura.value * 0.13 }],
  }));
  const floatSecondStyle = useAnimatedStyle(() => ({
    opacity: float.value * 0.7 + 0.1,
    transform: [{ translateY: -float.value * 16 }, { translateX: -float.value * 3 }],
  }));

  const height = Math.round(size * 1.05);
  const scale = size / 200;

  return (
    <View style={[{ width: size, height }, style]} accessibilityLabel={`PULSI, expresión ${mood.replace('_', ' ')}`} accessible>
      <Animated.View pointerEvents="none" style={[styles.aura, { width: size * 0.78, height: size * 0.78, borderRadius: size, left: size * 0.11, top: size * 0.12, borderColor: theme.mode === 'dark' ? '#5EE3D6' : '#2EC4B6' }, auraStyle]} />
      {mood === 'descansando' ? (
        <>
          <Animated.Text style={[styles.floatGlyph, { fontSize: 26 * scale, left: 156 * scale, top: 6 * scale, color: theme.colors.primary }, floatStyle]}>z</Animated.Text>
          <Animated.Text style={[styles.floatGlyph, { fontSize: 18 * scale, left: 174 * scale, top: 30 * scale, color: theme.colors.primary, opacity: 0.7 }, floatSecondStyle]}>z</Animated.Text>
        </>
      ) : null}
      {mood === 'pensando' ? (
        <Animated.Text style={[styles.floatGlyph, { fontSize: 28 * scale, left: 166 * scale, top: 4 * scale, color: theme.colors.gold }, floatStyle]}>?</Animated.Text>
      ) : null}
      {mood === 'sorprendido' ? (
        <Animated.Text style={[styles.floatGlyph, { fontSize: 30 * scale, left: 166 * scale, top: 0, color: theme.colors.gold }, floatStyle]}>!</Animated.Text>
      ) : null}
      {mood === 'motivando' ? (
        <Animated.Text style={[styles.floatGlyph, { fontSize: 22 * scale, left: 172 * scale, top: 0, color: theme.colors.gold }, floatSecondStyle]}>★</Animated.Text>
      ) : null}
      <Animated.View style={[{ width: size, height, marginTop: 6 * scale }, robotStyle]}>
        <Svg width={size} height={height} viewBox="0 0 200 210">
          <Defs>
            <LinearGradient id={`pulsiShell-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="1" stopColor="#CDEFEA" />
            </LinearGradient>
            <LinearGradient id={`pulsiTeal-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#55E1D2" />
              <Stop offset="1" stopColor="#0E8C86" />
            </LinearGradient>
            <LinearGradient id={`pulsiScreen-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#123F4A" />
              <Stop offset="1" stopColor="#071F2A" />
            </LinearGradient>
          </Defs>
          <Ellipse cx={100} cy={204} rx={58} ry={7} fill={theme.colors.shadow} opacity={theme.mode === 'dark' ? 0.45 : 0.12} />
          <Extra mood={mood} />
          {/* Antena y cofia clínica */}
          <Circle cx={100} cy={5} r={5} fill="#F4B740" />
          <Rect x={70} y={7} width={60} height={26} rx={12} fill={`url(#pulsiShell-${uid})`} stroke={TEAL} strokeWidth={4} />
          <Rect x={97} y={9} width={6} height={16} rx={2} fill={TEAL} />
          <Rect x={92} y={14} width={16} height={6} rx={2} fill={TEAL} />
          {/* Orejas / audífonos */}
          <Circle cx={30} cy={80} r={10} fill="#2EC4B6" stroke={TEAL} strokeWidth={3.5} />
          <Circle cx={170} cy={80} r={10} fill="#2EC4B6" stroke={TEAL} strokeWidth={3.5} />
          {/* Cabeza */}
          <Rect x={34} y={24} width={132} height={104} rx={42} fill={`url(#pulsiShell-${uid})`} stroke={TEAL} strokeWidth={4} />
          <Path d="M 48 47 Q 58 29 80 29" stroke="#FFFFFF" strokeWidth={5} opacity={0.8} fill="none" strokeLinecap="round" />
          {/* Pantalla facial */}
          <Rect x={52} y={44} width={96} height={66} rx={28} fill={`url(#pulsiScreen-${uid})`} stroke="#1B6670" strokeWidth={2} />
          <Path d="M 64 53 Q 100 44 136 53" stroke="#5EE3D6" strokeWidth={1.5} opacity={0.25} fill="none" />
          <Circle cx={64} cy={97} r={6} fill={CHEEK} opacity={0.55} />
          <Circle cx={136} cy={97} r={6} fill={CHEEK} opacity={0.55} />
          <Eyes mood={mood} />
          <Mouth mood={mood} />
          {/* Cuello y cuerpo */}
          <Rect x={90} y={126} width={20} height={12} fill={NECK} />
          <Arms mood={mood} />
          <Rect x={50} y={136} width={100} height={66} rx={32} fill={`url(#pulsiShell-${uid})`} stroke={TEAL} strokeWidth={4} />
          <Path d="M 68 143 Q 100 158 132 143" stroke="#9ADFD7" strokeWidth={3} fill="none" opacity={0.8} />
          <Circle cx={100} cy={169} r={19} fill={`url(#pulsiTeal-${uid})`} stroke="#0E8C86" strokeWidth={2} />
          <Path d="M 85 169 H 94 L 99 160 L 105 178 L 110 169 H 116" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={65} cy={184} r={3} fill="#2EC4B6" opacity={0.8} />
          <Circle cx={135} cy={184} r={3} fill="#2EC4B6" opacity={0.8} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  aura: { position: 'absolute', borderWidth: 2, borderStyle: 'dashed' },
  floatGlyph: {
    position: 'absolute',
    fontWeight: '800',
    zIndex: 2,
  },
});
