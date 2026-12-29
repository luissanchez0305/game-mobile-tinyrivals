import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DISPLAY, INK } from './theme';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(150)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,8,16,.6)' }]} />
      </Animated.View>
      <Animated.View entering={SlideInDown.duration(260)} style={[styles.sheet, { paddingBottom: inset.bottom + 22 }]}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {children}
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  sheet: { position: 'absolute', bottom: 0, alignSelf: 'center', width: '100%', maxWidth: 560, backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, gap: 12 },
  title: { fontFamily: DISPLAY, fontSize: 28, color: INK },
});
