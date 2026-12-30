import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { DISPLAY, INK } from '../../ui/theme';

interface Props {
  title: string;
  onBack: () => void;
  backLabel: string;
  stage: string;
  onStage?: string;
  right?: ReactNode;
  children: ReactNode;
}
/** Title bar with a way back, as in the two-player games. */
export function Frame({ title, onBack, backLabel, stage, onStage = INK, right, children }: Props) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: stage, paddingTop: inset.top, paddingBottom: inset.bottom }}>
      <View style={styles.bar}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={backLabel} style={styles.icon}>
          <Svg width={28} height={28} viewBox="0 0 24 24"><Path d="M15 4 L7 12 L15 20" stroke={onStage} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
        </Pressable>
        <Text style={[styles.title, { color: onStage }]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{title}</Text>
        {right ?? <View style={styles.icon} />}
      </View>
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 58 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: DISPLAY, fontSize: 25, textAlign: 'center' },
});
