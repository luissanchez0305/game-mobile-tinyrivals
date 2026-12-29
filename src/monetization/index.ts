import { isRunningInExpoGo } from 'expo';
import type { ComponentType, ReactNode } from 'react';
import { PreviewAdBanner, PreviewMonetizationProvider } from './PreviewMonetization';

export { useMonetization } from './context';

// Expo Go does not contain the ad or purchase modules, and importing them there would crash.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const native = isRunningInExpoGo() ? null : (require('./NativeMonetization') as typeof import('./NativeMonetization'));

export const MonetizationProvider: ComponentType<{ children: ReactNode }> = native?.NativeMonetizationProvider ?? PreviewMonetizationProvider;
export const AdBanner: ComponentType = native?.NativeAdBanner ?? PreviewAdBanner;
