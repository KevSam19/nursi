import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme';
import { typeScale, type Palette } from '@/theme/tokens';
import { tapFeedback } from '@/utils/haptics';

export type IoniconName = React.ComponentProps<typeof Ionicons>['name'];
export type ColorToken = keyof Palette;

// --------------------------------- Txt ---------------------------------

type TxtVariant = keyof typeof typeScale | 'label';
type TxtWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';

const DEFAULT_WEIGHT: Record<TxtVariant, TxtWeight> = {
  display: 'extrabold',
  title: 'extrabold',
  heading: 'bold',
  subheading: 'semibold',
  body: 'regular',
  small: 'regular',
  caption: 'semibold',
  label: 'semibold',
};

export type TxtProps = TextProps & {
  variant?: TxtVariant;
  color?: ColorToken | (string & {});
  weight?: TxtWeight;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
};

export function Txt({ variant = 'body', color, weight, align, style, children, ...rest }: TxtProps) {
  const theme = useTheme();
  const base = variant === 'label' ? theme.size.small : theme.size[variant];
  const fontSize = Math.round(base * theme.textScale);
  const paletteColor = color ? (theme.colors as Record<string, string>)[color] ?? color : theme.colors.text;
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[
        {
          fontFamily: theme.font[weight ?? DEFAULT_WEIGHT[variant]],
          fontSize,
          lineHeight: Math.round(fontSize * 1.34),
          color: paletteColor,
          textAlign: align,
          letterSpacing: variant === 'caption' || variant === 'label' ? 0.7 : 0,
          textTransform: variant === 'caption' || variant === 'label' ? 'uppercase' : 'none',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// -------------------------------- Screen --------------------------------

export type ScreenProps = {
  children: React.ReactNode;
  header?: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: React.ReactNode;
  backgroundColor?: string;
};

export function Screen({ children, header, scroll = true, padded = true, contentStyle, footer, backgroundColor }: ScreenProps) {
  const theme = useTheme();
  const pad = padded ? { paddingHorizontal: theme.space.lg, paddingTop: theme.space.md } : null;
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: backgroundColor ?? theme.colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[{ paddingBottom: theme.space.huge, gap: theme.space.md }, pad, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, pad, contentStyle]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function ScreenHeader({ title, subtitle, right, back = true, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; back?: boolean; onBack?: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const handleBack = () => {
    void tapFeedback('light');
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/inicio');
  };
  return (
    <View style={[styles.headerRow, { paddingHorizontal: theme.space.md, paddingVertical: theme.space.xs, gap: theme.space.xs }]}>
      {back ? (
        <Pressable
          onPress={handleBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Regresar"
          style={({ pressed }) => [
            styles.iconButton,
            { backgroundColor: pressed ? theme.colors.primarySoft : theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={22} color={theme.colors.text} />
        </Pressable>
      ) : null}
      <View style={styles.flex}>
        <Txt variant="subheading" weight="bold" numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="caption" color="textMuted" numberOfLines={1} style={{ letterSpacing: 0.2, textTransform: 'none' }}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// --------------------------------- Card ---------------------------------

export function Card({
  children,
  onPress,
  style,
  padding = 'md',
  tone = 'surface',
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padding?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'surface' | 'alt' | 'primary' | 'accent';
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const bg =
    tone === 'alt' ? theme.colors.surfaceAlt : tone === 'primary' ? theme.colors.primarySoft : tone === 'accent' ? theme.colors.accentSoft : theme.colors.surface;
  const base: StyleProp<ViewStyle> = [
    {
      backgroundColor: tone === 'surface' || tone === 'alt' ? bg : bg,
      borderRadius: theme.radius.lg,
      padding: theme.space[padding] ?? theme.space.md,
      borderWidth: 1,
      borderColor: tone === 'surface' ? theme.colors.border : 'transparent',
      ...theme.shadow.card,
    },
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      onPress={() => {
        void tapFeedback('light');
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, pressed ? { opacity: 0.88, transform: [{ scale: 0.992 }] } : null]}
    >
      {children}
    </Pressable>
  );
}

// ------------------------------- AppButton -------------------------------

export type AppButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  rightIcon,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: IoniconName;
  rightIcon?: IoniconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const height = size === 'sm' ? 40 : size === 'lg' ? 56 : 48;
  const horizontal = size === 'sm' ? theme.space.md : theme.space.lg;
  const fontSize = Math.round((size === 'sm' ? 13 : size === 'lg' ? 16 : 15) * theme.textScale);

  let bg: string;
  let fg: string;
  let borderColor = 'transparent';
  let borderWidth = 0;
  switch (variant) {
    case 'secondary':
      bg = theme.colors.primarySoft;
      fg = theme.colors.primary;
      break;
    case 'soft':
      bg = theme.colors.surfaceAlt;
      fg = theme.colors.text;
      borderColor = theme.colors.border;
      borderWidth = 1;
      break;
    case 'ghost':
      bg = 'transparent';
      fg = theme.colors.primary;
      break;
    case 'danger':
      bg = theme.colors.danger;
      fg = '#FFFFFF';
      break;
    case 'primary':
    default:
      bg = theme.colors.primary;
      fg = theme.colors.onPrimary;
      break;
  }

  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        void tapFeedback(variant === 'primary' ? 'medium' : 'light');
        onPress();
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        {
          minHeight: height,
          paddingHorizontal: horizontal,
          paddingVertical: theme.space.xs,
          borderRadius: theme.radius.pill,
          backgroundColor: bg,
          borderColor,
          borderWidth,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: theme.space.xs,
          opacity: isDisabled ? 0.5 : pressed ? 0.86 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Ionicons name={icon} size={Math.round(18 * Math.min(theme.textScale, 1.2))} color={fg} />
      ) : null}
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={{ fontFamily: theme.font.bold, fontSize, color: fg, letterSpacing: 0.1 }}
      >
        {label}
      </Text>
      {rightIcon && !loading ? <Ionicons name={rightIcon} size={Math.round(18 * Math.min(theme.textScale, 1.2))} color={fg} /> : null}
    </Pressable>
  );
}

// --------------------------------- Chip ---------------------------------

export function Chip({
  label,
  icon,
  selected = false,
  onPress,
  tone = 'neutral',
}: {
  label: string;
  icon?: IoniconName;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'gold';
}) {
  const theme = useTheme();
  const toneColors: Record<string, { bg: string; fg: string }> = {
    neutral: { bg: theme.colors.surfaceAlt, fg: theme.colors.textMuted },
    primary: { bg: theme.colors.primarySoft, fg: theme.colors.primary },
    success: { bg: theme.colors.successSoft, fg: theme.colors.success },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning },
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger },
    gold: { bg: theme.colors.warningSoft, fg: theme.colors.gold },
  };
  const c = selected ? { bg: theme.colors.primary, fg: theme.colors.onPrimary } : toneColors[tone] ?? toneColors.neutral!;
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={14} color={c.fg} /> : null}
      <Txt variant="caption" weight="semibold" color={c.fg} style={{ letterSpacing: 0.2, textTransform: 'none' }} numberOfLines={1}>
        {label}
      </Txt>
    </>
  );
  const base: StyleProp<ViewStyle> = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.space.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: c.bg,
    alignSelf: 'flex-start',
  };
  if (!onPress) return <View style={base}>{content}</View>;
  return (
    <Pressable
      onPress={() => {
        void tapFeedback('light');
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [base, { opacity: pressed ? 0.8 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

// ------------------------------ FadeIn ---------------------------------

/** Entrada suave: fade + sube unos px. Respeta "reducir movimiento". */
export function FadeIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const anim = React.useRef(new Animated.Value(theme.reduceMotion ? 1 : 0)).current;
  React.useEffect(() => {
    if (theme.reduceMotion) {
      anim.setValue(1);
      return undefined;
    }
    anim.setValue(0);
    const animation = Animated.timing(anim, {
      toValue: 1,
      duration: 420,
      delay,
      useNativeDriver: true,
      easing: Animated.Easing.out(Animated.Easing.cubic),
    });
    animation.start();
    return () => animation.stop();
  }, [anim, delay, theme.reduceMotion]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return (
    <Animated.View style={[style, { opacity: anim, transform: [{ translateY }] }]}>{children}</Animated.View>
  );
}

// ------------------------------ ProgressBar ------------------------------

export function ProgressBar({ percent, color, height = 8, trackColor }: { percent: number; color?: string; height?: number; trackColor?: string }) {
  const theme = useTheme();
  const safe = Math.max(0, Math.min(100, Math.round(percent)));
  const anim = React.useRef(new Animated.Value(theme.reduceMotion ? safe : 0)).current;
  React.useEffect(() => {
    if (theme.reduceMotion) {
      anim.setValue(safe);
      return undefined;
    }
    const animation = Animated.timing(anim, { toValue: safe, duration: 650, useNativeDriver: false, easing: Animated.Easing.out(Animated.Easing.cubic) });
    animation.start();
    return () => animation.stop();
  }, [anim, safe, theme.reduceMotion]);
  const width = anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: safe }}
      style={{ height, borderRadius: height / 2, backgroundColor: trackColor ?? theme.colors.surfaceAlt, overflow: 'hidden' }}
    >
      <Animated.View style={{ width, height: '100%', borderRadius: height / 2, backgroundColor: color ?? theme.colors.primary }} />
    </View>
  );
}

// --------------------------------- Field ---------------------------------

export type FieldProps = TextInputProps & {
  label?: string;
  helper?: string;
  error?: string | null;
  icon?: IoniconName;
  containerStyle?: StyleProp<ViewStyle>;
  keyboardType?: KeyboardTypeOptions;
};

export function Field({ label, helper, error, icon, containerStyle, multiline, style, ...rest }: FieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = React.useState(false);
  const fontSize = Math.round(theme.size.body * theme.textScale);
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <Txt variant="label" color="textMuted">
          {label}
        </Txt>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: theme.space.xs,
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radius.md,
          borderWidth: 1.5,
          borderColor: error ? theme.colors.danger : focused ? theme.colors.primary : theme.colors.border,
          paddingHorizontal: theme.space.md,
          paddingVertical: multiline ? theme.space.sm : 4,
          minHeight: 48,
        }}
      >
        {icon ? <Ionicons name={icon} size={18} color={theme.colors.textMuted} style={{ marginTop: multiline ? 4 : 0 }} /> : null}
        <TextInput
          allowFontScaling={false}
          placeholderTextColor={theme.colors.textMuted}
          selectionColor={theme.colors.primary}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          {...rest}
          style={[
            {
              flex: 1,
              fontFamily: theme.font.regular,
              fontSize,
              lineHeight: Math.round(fontSize * 1.4),
              color: theme.colors.text,
              paddingVertical: theme.space.xs,
              textAlignVertical: multiline ? 'top' : 'center',
              minHeight: multiline ? 96 : undefined,
            },
            style,
          ]}
        />
      </View>
      {error ? (
        <Txt variant="small" color="danger" weight="medium">
          {error}
        </Txt>
      ) : helper ? (
        <Txt variant="small" color="textMuted">
          {helper}
        </Txt>
      ) : null}
    </View>
  );
}

// ------------------------------- Segmented -------------------------------

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, backgroundColor: theme.colors.surfaceAlt, padding: 4, borderRadius: theme.radius.md }}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            onPress={() => {
              void tapFeedback('light');
              onChange(opt.value);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={{
              flexGrow: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 9,
              paddingHorizontal: theme.space.sm,
              borderRadius: theme.radius.sm,
              backgroundColor: selected ? theme.colors.primary : 'transparent',
            }}
          >
            <Txt variant="small" weight="semibold" color={selected ? 'onPrimary' : 'textMuted'}>
              {opt.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------- Sections & misc ----------------------------

export function SectionTitle({ title, subtitle, actionLabel, onAction }: { title: string; subtitle?: string; actionLabel?: string; onAction?: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: theme.space.xs }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="heading" weight="bold">
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="small" color="textMuted">
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {actionLabel ? (
        <Pressable
          onPress={() => {
            void tapFeedback('light');
            if (onAction) onAction();
            else router.push('/buscar');
          }}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Txt variant="small" weight="bold" color="primary">
            {actionLabel}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

export function IconBadge({ icon, color, bg, size = 44, iconSize = 22 }: { icon: IoniconName; color?: string; bg?: string; size?: number; iconSize?: number }) {
  const theme = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? theme.colors.primarySoft }}>
      <Ionicons name={icon} size={iconSize} color={color ?? theme.colors.primary} />
    </View>
  );
}

export function InfoNote({ tone = 'info', title, text, icon }: { tone?: 'info' | 'warning' | 'success' | 'danger'; title?: string; text: string; icon?: IoniconName }) {
  const theme = useTheme();
  const map = {
    info: { bg: theme.colors.primarySoft, fg: theme.colors.primary, icon: 'information-circle-outline' as IoniconName },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning, icon: 'alert-circle-outline' as IoniconName },
    success: { bg: theme.colors.successSoft, fg: theme.colors.success, icon: 'checkmark-circle-outline' as IoniconName },
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger, icon: 'warning-outline' as IoniconName },
  };
  const c = map[tone];
  return (
    <View style={{ flexDirection: 'row', gap: theme.space.sm, backgroundColor: c.bg, borderRadius: theme.radius.md, padding: theme.space.md }}>
      <Ionicons name={icon ?? c.icon} size={20} color={c.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? (
          <Txt variant="small" weight="bold" color={c.fg}>
            {title}
          </Txt>
        ) : null}
        <Txt variant="small" color="text" style={{ lineHeight: Math.round(theme.size.small * theme.textScale * 1.45) }}>
          {text}
        </Txt>
      </View>
    </View>
  );
}

export function EmptyState({ icon, title, message, actionLabel, onAction }: { icon: IoniconName; title: string; message: string; actionLabel?: string; onAction?: () => void }) {
  const theme = useTheme();
  return (
    <Card style={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.xxl }}>
      <IconBadge icon={icon} size={64} iconSize={30} />
      <Txt variant="subheading" weight="bold" align="center">
        {title}
      </Txt>
      <Txt variant="small" color="textMuted" align="center">
        {message}
      </Txt>
      {actionLabel && onAction ? <AppButton label={actionLabel} onPress={onAction} size="sm" style={{ marginTop: theme.space.xs }} /> : null}
    </Card>
  );
}

export function LoadingState({ label = 'Cargando…' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View style={{ paddingVertical: theme.space.xxl, alignItems: 'center', gap: theme.space.sm }}>
      <ActivityIndicator color={theme.colors.primary} />
      <Txt variant="small" color="textMuted">
        {label}
      </Txt>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: theme.space.sm, backgroundColor: theme.colors.dangerSoft, borderColor: 'transparent' }}>
      <Txt variant="subheading" weight="bold" color="danger">
        Algo no salió bien
      </Txt>
      <Txt variant="small" color="text">
        {message}
      </Txt>
      {onRetry ? <AppButton label="Reintentar" onPress={onRetry} variant="secondary" size="sm" icon="refresh-outline" /> : null}
    </Card>
  );
}

export function StatTile({ icon, label, value, hint, tone = 'primary' }: { icon: IoniconName; label: string; value: string; hint?: string; tone?: 'primary' | 'gold' | 'success' | 'danger' }) {
  const theme = useTheme();
  const color = tone === 'gold' ? theme.colors.gold : tone === 'success' ? theme.colors.success : tone === 'danger' ? theme.colors.danger : theme.colors.primary;
  return (
    <View style={{ flex: 1, minWidth: 140, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.space.md, borderWidth: 1, borderColor: theme.colors.border, gap: 6 }}>
      <IconBadge icon={icon} color={color} bg={tone === 'gold' ? theme.colors.warningSoft : tone === 'danger' ? theme.colors.dangerSoft : theme.colors.primarySoft} size={36} iconSize={18} />
      <Txt variant="title" weight="extrabold">
        {value}
      </Txt>
      <Txt variant="caption" color="textMuted">
        {label}
      </Txt>
      {hint ? (
        <Txt variant="small" color="textMuted">
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
