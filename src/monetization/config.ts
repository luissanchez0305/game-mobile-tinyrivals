import { Platform } from 'react-native';

/**
 * Your real AdMob unit ids, from .env (see README). Development builds always use Google's test ads:
 * clicking your own live ads can get an AdMob account suspended.
 */
const live = {
  banner: Platform.select({ ios: process.env.EXPO_PUBLIC_IOS_BANNER_ID, android: process.env.EXPO_PUBLIC_ANDROID_BANNER_ID }),
  interstitial: Platform.select({ ios: process.env.EXPO_PUBLIC_IOS_INTERSTITIAL_ID, android: process.env.EXPO_PUBLIC_ANDROID_INTERSTITIAL_ID }),
};
export const liveUnit = (kind: keyof typeof live): string | null => (__DEV__ ? null : live[kind] || null);
