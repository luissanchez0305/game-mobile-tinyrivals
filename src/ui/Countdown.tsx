import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { tapHeavy, tapLight } from './haptics';
import { DISPLAY } from './theme';

/** 3, 2, 1, Go, shown the right way up for both players. */
export function Countdown({ onDone, color = '#fff' }: { onDone: () => void; color?: string }) {
  const [n, setN] = useState(3);
  const scale = useSharedValue(0.4);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (n < 0) return;
    if (n > 0) tapLight();
    else {
      tapHeavy();
      done.current();
    }
    scale.set(withSequence(withTiming(0.4, { duration: 0 }), withTiming(1, { duration: 260 })));
    const id = setTimeout(() => setN(n - 1), n > 0 ? 700 : 500);
    return () => clearTimeout(id);
  }, [n, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  if (n < 0) return null;
  const text = <Animated.View style={style}><Text style={[styles.n, { color }]}>{n > 0 ? n : 'Go!'}</Text></Animated.View>;
  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap]}>
      <View style={[styles.half, { transform: [{ rotate: '180deg' }] }]}>{text}</View>
      <View style={styles.half}>{text}</View>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { pointerEvents: 'none' },
  half: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  n: { fontFamily: DISPLAY, fontSize: 96, textShadowColor: 'rgba(0,0,0,.35)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 10 },
});
