import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SUN } from '../ui/theme';

/** Empty strip between the menu and the banner. AdMob counts taps meant for a nearby button as accidental clicks. */
export const BANNER_GAP = 24;

export function BannerFrame({ children }: { children: ReactNode }) {
  return <View testID="banner-frame" style={styles.frame}>{children}</View>;
}

const styles = StyleSheet.create({
  frame: { paddingTop: BANNER_GAP, backgroundColor: SUN, borderTopWidth: 2, borderTopColor: '#E3AC12', alignItems: 'stretch' },
});
