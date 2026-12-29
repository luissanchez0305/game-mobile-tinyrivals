import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const run = (f: () => Promise<void>) => {
  // Haptics are a nicety: a device without them must never break a game.
  if (Platform.OS !== 'web') f().catch(() => {});
};
export const tapLight = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const tapHeavy = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
export const buzzWin = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const buzzBad = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
