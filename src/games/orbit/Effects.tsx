import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { RAINBOW } from '../../ui/theme';

const TAU = Math.PI * 2;

function Aurora({ color, size, x, y, phase, clock }: { color: string; size: number; x: number; y: number; phase: number; clock: SharedValue<number> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const style = useAnimatedStyle(() => {
    const t = clock.get() * TAU + phase;
    return { opacity: 0.55 + 0.25 * Math.sin(t * 3), transform: [{ translateX: Math.sin(t) * size * 0.22 }, { translateY: Math.cos(t * 2) * size * 0.14 }, { scale: 1 + 0.14 * Math.sin(t * 2) }] };
  });
  return (
    <Animated.View style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity="0.8" />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Star({ x, y, r, phase, clock }: { x: number; y: number; r: number; phase: number; clock: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(clock.get() * TAU * 9 + phase), 3) }));
  return <Animated.View style={[styles.abs, { left: x, top: y, width: r, height: r, borderRadius: r, backgroundColor: '#fff' }, style]} />;
}

/** Slow northern lights and twinkling stars behind the board. `still` holds them in place. */
export const Sky = memo(function Sky({ width, height, still }: { width: number; height: number; still: boolean }) {
  const clock = useSharedValue(0);
  useEffect(() => {
    // Whole turns only, so the loop has no visible seam.
    if (!still) clock.set(withRepeat(withTiming(1, { duration: 36_000, easing: Easing.linear }), -1));
  }, [clock, still]);
  const [stars] = useState(() => Array.from({ length: 34 }, () => ({ u: Math.random(), v: Math.random(), r: 1.5 + Math.random() * 2.5, phase: Math.random() * TAU })));
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]}>
      <Aurora clock={clock} color="#E0246E" size={width * 1.25} x={width * 0.08} y={height * 0.16} phase={0} />
      <Aurora clock={clock} color="#0C9CB8" size={width * 1.35} x={width * 0.98} y={height * 0.5} phase={2} />
      <Aurora clock={clock} color="#F2811D" size={width * 1.1} x={width * 0.18} y={height * 0.95} phase={4} />
      {stars.map((s, i) => <Star key={i} clock={clock} x={s.u * width} y={s.v * height} r={s.r} phase={s.phase} />)}
    </View>
  );
});

export type RimMode = 'idle' | 'armed' | 'win';

function Lamp({ i, n, radius, phase, mode, heat, tint }: { i: number; n: number; radius: number; phase: SharedValue<number>; mode: RimMode; heat: SharedValue<number>; tint: string }) {
  const a = (i / n) * TAU;
  const size = radius * 0.055;
  const win = mode === 'win';
  const armed = mode === 'armed';
  const style = useAnimatedStyle(() => {
    // Three comets chase each other counterclockwise around the rim.
    const d = (((i / n + phase.get()) * 3) % 1 + 1) % 1;
    const comet = Math.pow(1 - d, 4);
    const glow = Math.max(comet, heat.get(), armed ? 0.5 + 0.5 * Math.sin(phase.get() * TAU * 8) : 0);
    const hue = (((i / n + phase.get()) % 1) + 1) % 1;
    return {
      opacity: 0.28 + 0.72 * (win ? 0.6 + 0.4 * comet : glow),
      backgroundColor: win ? interpolateColor(hue, [0, 0.2, 0.4, 0.6, 0.8, 1], [RAINBOW[0], RAINBOW[2], RAINBOW[3], RAINBOW[4], RAINBOW[5], RAINBOW[0]]) : interpolateColor(glow, [0, 1], [tint, '#FFFFFF']),
      transform: [{ scale: 0.8 + 0.7 * glow }],
    };
  });
  return (
    <Animated.View
      style={[styles.abs, {
        left: radius + Math.cos(a) * radius * 0.93 - size / 2, top: radius + Math.sin(a) * radius * 0.93 - size / 2,
        width: size, height: size, borderRadius: size, boxShadow: `0 0 ${size}px ${win ? '#fff' : tint}`,
      }, style]}
    />
  );
}

/** Ring of lamps around the board. They take the colour of whoever is to move. */
export const Rim = memo(function Rim({ radius, phase, mode, heat, tint }: { radius: number; phase: SharedValue<number>; mode: RimMode; heat: SharedValue<number>; tint: string }) {
  const n = 30;
  return <View style={[StyleSheet.absoluteFill, styles.none]}>{Array.from({ length: n }, (_, i) => <Lamp key={i} i={i} n={n} radius={radius} phase={phase} mode={mode} heat={heat} tint={tint} />)}</View>;
});

function Spark({ t, a, reach, size, color }: { t: SharedValue<number>; a: number; reach: number; size: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const d = reach * (1 - Math.pow(1 - t.get(), 3));
    return { opacity: 1 - t.get(), transform: [{ translateX: Math.cos(a) * d }, { translateY: Math.sin(a) * d + 26 * t.get() * t.get() }, { scale: 1 - t.get() * 0.7 }] };
  });
  return <Animated.View style={[styles.abs, { left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: size, backgroundColor: color }, style]} />;
}

/** Shockwave ring plus flying sparks, played once at a point. */
export const Burst = memo(function Burst({ x, y, size, color, sparks = 12, delay = 0 }: { x: number; y: number; size: number; color: string; sparks?: number; delay?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 720, easing: Easing.out(Easing.quad) })));
  }, [t, delay]);
  const [bits] = useState(() => Array.from({ length: sparks }, (_, i) => ({ a: (i / sparks) * TAU + Math.random() * 0.4, reach: size * (0.75 + Math.random() * 0.75), s: 4 + Math.random() * 5 })));
  const ring = useAnimatedStyle(() => ({ opacity: t.get() === 0 ? 0 : 1 - t.get(), transform: [{ scale: 0.3 + t.get() * 1.7 }] }));
  const wrap = useAnimatedStyle(() => ({ opacity: t.get() === 0 ? 0 : 1 }));
  return (
    <View style={[styles.abs, styles.none, { left: x, top: y }]}>
      <Animated.View style={[styles.abs, { left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: size, borderWidth: 4, borderColor: color }, ring]} />
      <Animated.View style={wrap}>{bits.map((b, i) => <Spark key={i} t={t} a={b.a} reach={b.reach} size={b.s} color={i % 3 ? color : '#fff'} />)}</Animated.View>
    </View>
  );
});

/** Rainbow beam that shoots through the winning line. */
export function Beam({ from, to, thickness }: { from: { x: number; y: number }; to: { x: number; y: number }; thickness: number }) {
  const grow = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    grow.set(withTiming(1, { duration: 520, easing: Easing.out(Easing.exp) }));
    pulse.set(withRepeat(withTiming(1, { duration: 480, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [grow, pulse]);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) + thickness * 5;
  const angle = Math.atan2(dy, dx);
  const box = { left: (from.x + to.x) / 2 - length / 2, top: (from.y + to.y) / 2 - thickness, width: length, height: thickness * 2 };
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle}rad` }, { scaleX: grow.get() }, { scaleY: 0.8 + pulse.get() * 0.5 }] }));
  const glow = useAnimatedStyle(() => ({ opacity: 0.3 + pulse.get() * 0.35 }));
  return (
    <Animated.View style={[styles.abs, styles.none, box, { justifyContent: 'center' }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: thickness, overflow: 'hidden' }, glow]}>
        <LinearGradient colors={RAINBOW} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <LinearGradient colors={RAINBOW} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: thickness * 0.8, borderRadius: thickness }} />
      <View style={[styles.abs, { left: thickness, right: thickness, height: thickness * 0.24, borderRadius: thickness, backgroundColor: '#fff' }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  none: { pointerEvents: 'none' },
  clip: { overflow: 'hidden', pointerEvents: 'none' },
});
