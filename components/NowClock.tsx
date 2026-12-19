import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Txt } from '@/components/ui';
import { useNowClock } from '@/utils/now';

/** Reloj vivo: Now: Saturday, 19 December 2026, 05:20 (America/Mexico_City) */
export function NowClock({ style }: { style?: StyleProp<ViewStyle> }) {
  const text = useNowClock();
  return (
    <View style={style}>
      <Txt variant="small" color="textMuted" numberOfLines={1}>
        {text}
      </Txt>
    </View>
  );
}
