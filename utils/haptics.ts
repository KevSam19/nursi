import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSettingsStore } from '@/stores/useSettings';

export async function tapFeedback(kind: 'light' | 'medium' | 'success' | 'warning' = 'light'): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!useSettingsStore.getState().haptics) return;
  try {
    if (kind === 'success') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === 'warning') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else if (kind === 'medium') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // El haptico es opcional: si el dispositivo no lo soporta, se ignora.
  }
}
