import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { RAINBOW } from './theme';

interface Piece { x: number; vx: number; vy: number; spin: number; w: number; h: number; color: string }
const G = 1500;
const SECONDS = 3.2;

function Bit({ p, t, height }: { p: Piece; t: SharedValue<number>; height: number }) {
  const style = useAnimatedStyle(() => {
    const s = t.get() * SECONDS;
    return {
      opacity: t.get() > 0.8 ? (1 - t.get()) * 5 : 1,
      transform: [
        { translateX: p.x + p.vx * s * Math.exp(-s * 0.35) },
        { translateY: height + p.vy * s + (G * s * s) / 2 },
        { rotate: `${p.spin * s}deg` },
        { scaleY: Math.cos(p.spin * s * 0.03) },
      ],
    };
  });
  return <Animated.View style={[styles.bit, { width: p.w, height: p.h, backgroundColor: p.color, borderRadius: p.w === p.h ? p.w : 2 }, style]} />;
}

/** Two confetti cannons, fired once from the bottom corners. */
export function Confetti({ width, height, colors = RAINBOW, count = 70 }: { width: number; height: number; colors?: readonly string[]; count?: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  const [pieces] = useState<Piece[]>(() =>
    Array.from({ length: count }, (_, i) => {
      const left = i % 2 === 0;
      const w = 6 + Math.random() * 7;
      return {
        x: left ? -10 : width + 10,
        vx: (left ? 1 : -1) * (60 + Math.random() * width * 0.75),
        vy: -Math.sqrt(2 * G * height * (0.35 + Math.random() * 0.6)),
        spin: (Math.random() - 0.5) * 900,
        w,
        h: Math.random() < 0.3 ? w : w * 1.7,
        color: colors[i % colors.length],
      };
    }),
  );
  useEffect(() => {
    t.set(withTiming(1, { duration: SECONDS * 1000, easing: Easing.linear }));
  }, [t]);
  if (reduced) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]}>
      {pieces.map((p, i) => <Bit key={i} p={p} t={t} height={height} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', pointerEvents: 'none' },
  bit: { position: 'absolute', left: 0, top: 0 },
});
