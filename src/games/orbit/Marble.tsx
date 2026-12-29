import { memo, useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { RINGS } from '../../logic/orbit';
import type { Player } from '../../logic/types';
import { PLAYERS } from '../../ui/theme';

export const ROLL_MS = 620;
const GLASS: Record<Player, { core: string; mid: string; rim: string; swirl: string; swirl2: string }> = {
  0: { core: '#FFD9A0', mid: '#FF5A2E', rim: '#A3121C', swirl: '#FFE680', swirl2: '#FFFFFF' },
  1: { core: '#D8FBFF', mid: '#1FA8FF', rim: '#0A3C9E', swirl: '#7CFFE9', swirl2: '#FFFFFF' },
};

/** A glass marble. The swirl is its own layer so it can spin while the light stays put. */
export const MarbleFace = memo(function MarbleFace({ player, size, spin }: { player: Player; size: number; spin?: SharedValue<number> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = GLASS[player];
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin ? spin.get() : 20}deg` }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`b${id}`} cx="42%" cy="38%" r="62%">
            <Stop offset="0" stopColor={g.core} />
            <Stop offset="0.5" stopColor={g.mid} />
            <Stop offset="1" stopColor={g.rim} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="49" fill={`url(#b${id})`} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <ClipPath id={`c${id}`}><Circle cx="50" cy="50" r="45" /></ClipPath>
          </Defs>
          <G clipPath={`url(#c${id})`}>
            <Path d="M8 62 C 28 28, 48 86, 92 34 C 74 78, 40 58, 8 62 Z" fill={g.swirl} opacity="0.85" />
            <Path d="M18 40 C 38 20, 60 52, 84 58 C 62 66, 42 38, 18 40 Z" fill={g.swirl2} opacity="0.5" />
          </G>
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Ellipse cx="35" cy="25" rx="17" ry="10" fill="#fff" opacity="0.85" transform="rotate(-28 35 25)" />
        <Path d="M22 74 A 38 38 0 0 0 78 74 A 44 44 0 0 1 22 74 Z" fill="#fff" opacity="0.4" />
      </Svg>
    </View>
  );
});

export interface MarbleModel {
  id: number;
  player: Player;
  ring: 0 | 1;
  /** Position along the ring. Only ever grows, so rolling never jumps backwards. */
  step: number;
}

/** Where a marble is, in points, at a fractional position along its ring. */
function along(ring: 0 | 1, pos: number, cell: number): { x: number; y: number } {
  'worklet';
  const path = RINGS[ring];
  const n = path.length;
  const whole = Math.floor(pos);
  const f = pos - whole;
  const a = path[((whole % n) + n) % n];
  const b = path[(((whole + 1) % n) + n) % n];
  return {
    x: ((a % 4) * (1 - f) + (b % 4) * f) * cell,
    y: (Math.floor(a / 4) * (1 - f) + Math.floor(b / 4) * f) * cell,
  };
}

function Ghost({ pos, travel, k, model, cell, size }: { pos: SharedValue<number>; travel: SharedValue<number>; k: number; model: MarbleModel; cell: number; size: number }) {
  const { ring, player } = model;
  const style = useAnimatedStyle(() => {
    const speed = Math.sin(Math.PI * travel.get());
    const p = along(ring, pos.get() - k * 0.17 * speed, cell);
    return { opacity: speed * (0.55 - k * 0.11), transform: [{ translateX: p.x }, { translateY: p.y }, { scale: 1 - k * 0.14 }] };
  });
  const inset = (cell - size) / 2;
  return <Animated.View style={[styles.abs, { left: inset, top: inset, width: size, height: size, borderRadius: size, backgroundColor: player === 0 ? '#FF7A3D' : '#3EC5FF' }, style]} />;
}

export const Marble = memo(function Marble({ model, cell, winning, dimmed, order }: { model: MarbleModel; cell: number; winning: boolean; dimmed: boolean; order: number }) {
  const { ring, step, player } = model;
  const size = cell * 0.78;
  const pos = useSharedValue(step);
  const travel = useSharedValue(1);
  const drop = useSharedValue(0);
  const spin = useSharedValue(step * -175);
  const cheer = useSharedValue(0);
  const fade = useSharedValue(1);

  useEffect(() => {
    drop.set(withSpring(1, { damping: 11, stiffness: 190, mass: 0.8 }));
  }, [drop]);
  useEffect(() => {
    if (pos.get() === step) return;
    travel.set(0);
    travel.set(withTiming(1, { duration: ROLL_MS, easing: Easing.inOut(Easing.quad) }));
    pos.set(withTiming(step, { duration: ROLL_MS, easing: Easing.inOut(Easing.cubic) }));
    spin.set(withTiming(step * -175, { duration: ROLL_MS + 260, easing: Easing.out(Easing.cubic) }));
  }, [step, pos, travel, spin]);
  useEffect(() => {
    fade.set(withTiming(dimmed ? 0.35 : 1, { duration: 400 }));
    if (winning) {
      cheer.set(withDelay(order * 110, withRepeat(withSequence(withTiming(1, { duration: 280 }), withTiming(0, { duration: 380 })), -1)));
    }
  }, [winning, dimmed, order, cheer, fade]);

  const style = useAnimatedStyle(() => {
    const p = along(ring, pos.get(), cell);
    // Falls in from above the board, then hops a little while rolling over the ridge between cells.
    const hop = Math.sin(Math.PI * travel.get()) * 0.13;
    const scale = 1 + (1 - drop.get()) * 1.6 + hop + cheer.get() * 0.2;
    return { opacity: Math.min(1, drop.get() * 3) * fade.get(), transform: [{ translateX: p.x }, { translateY: p.y - (1 - drop.get()) * cell * 0.9 }, { scale }] };
  });
  const shadow = useAnimatedStyle(() => {
    const p = along(ring, pos.get(), cell);
    const lift = 1 - drop.get();
    return { opacity: 0.5 * drop.get(), transform: [{ translateX: p.x + lift * 16 }, { translateY: p.y + size * 0.1 + lift * 22 }, { scale: 1 + lift * 0.7 }] };
  });
  const halo = useAnimatedStyle(() => ({ opacity: cheer.get() * 0.9, transform: [{ scale: 1 + cheer.get() * 0.35 }] }));
  const inset = (cell - size) / 2;
  return (
    <>
      {[3, 2, 1].map((k) => <Ghost key={k} k={k} pos={pos} travel={travel} model={model} cell={cell} size={size} />)}
      <Animated.View style={[styles.abs, { left: inset, top: inset, width: size, height: size, borderRadius: size, backgroundColor: '#000' }, shadow]} />
      <Animated.View style={[styles.abs, { left: inset, top: inset, width: size, height: size }, style]}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: PLAYERS[player].light }, halo]} />
        <MarbleFace player={player} size={size} spin={spin} />
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({ abs: { position: 'absolute' } });
