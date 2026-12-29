import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CORNER_R, GOALS_TO_WIN, GOAL_HALF, MALLET_R, PUCK_R, resetTable, stepTable, type Table } from '../logic/hockey';
import { other, type Player } from '../logic/types';
import { Countdown } from '../ui/Countdown';
import { buzzWin, tapHeavy, tapLight } from '../ui/haptics';
import { DISPLAY, INK, PLAYERS } from '../ui/theme';
import { useFingers } from '../ui/useFingers';
import type { GameDef, GameProps } from './types';

function Mallet({ player, size }: { player: Player; size: number }) {
  const c = PLAYERS[player];
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: c.color, borderWidth: size * 0.07, borderColor: c.dark, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.42, height: size * 0.42, borderRadius: size, backgroundColor: c.light, borderWidth: size * 0.04, borderColor: c.dark }} />
    </View>
  );
}

function AirHockeyGame({ width, height, onFinish }: GameProps) {
  const W = Math.min(width - 16, (height - 16) / 1.3);
  const H = Math.min(height - 16, W * 1.95);
  const h = H / W;
  const table = useSharedValue<Table>(resetTable(h, null));
  const targets = useSharedValue([{ x: 0.5, y: h - 0.2 }, { x: 0.5, y: 0.2 }]);
  const running = useSharedValue(false);
  const flash = useSharedValue(0);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [last, setLast] = useState<Player>(0);
  const live = useRef<[number, number]>([0, 0]);
  const wanted = useRef([{ x: 0.5, y: h - 0.2 }, { x: 0.5, y: 0.2 }]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const surface = useRef<ComponentRef<typeof View>>(null);
  const fingers = useFingers(surface, H, (p, x, y) => {
    wanted.current[p] = { x: x / W, y: y / W };
    targets.set([...wanted.current]);
  });

  const scored = useCallback((p: Player) => {
    tapHeavy();
    live.current = p === 0 ? [live.current[0] + 1, live.current[1]] : [live.current[0], live.current[1] + 1];
    setScore(live.current);
    setLast(p);
    if (live.current[p] >= GOALS_TO_WIN) {
      buzzWin();
      onFinish(p);
      return;
    }
    timer.current = setTimeout(() => {
      // The player who conceded gets the puck.
      const fresh = resetTable(h, other(p));
      const m = table.get().mallets;
      table.set({ puck: fresh.puck, mallets: m, goal: null, hit: 0 });
      running.set(true);
    }, 900);
  }, [h, onFinish, table, running]);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (!running.get()) return;
    const next = stepTable(table.get(), targets.get(), h, Math.min(0.04, (timeSincePreviousFrame ?? 16) / 1000));
    if (next.goal !== null) {
      running.set(false);
      flash.set(withSequence(withTiming(0.8, { duration: 90 }), withTiming(0, { duration: 700 })));
      scheduleOnRN(scored, next.goal);
    }
    table.set(next);
  });
  useAnimatedReaction(() => table.get().hit > 0.5, (now, before) => {
    if (now && !before) scheduleOnRN(tapLight);
  });

  const puck = useAnimatedStyle(() => ({ transform: [{ translateX: (table.get().puck.x - PUCK_R) * W }, { translateY: (table.get().puck.y - PUCK_R) * W }] }));
  const trail = useAnimatedStyle(() => {
    const p = table.get().puck;
    return { opacity: Math.min(0.5, Math.hypot(p.vx, p.vy) * 0.3), transform: [{ translateX: (p.x - PUCK_R - p.vx * 0.03) * W }, { translateY: (p.y - PUCK_R - p.vy * 0.03) * W }] };
  });
  const m0 = useAnimatedStyle(() => ({ transform: [{ translateX: (table.get().mallets[0].x - MALLET_R) * W }, { translateY: (table.get().mallets[0].y - MALLET_R) * W }] }));
  const m1 = useAnimatedStyle(() => ({ transform: [{ translateX: (table.get().mallets[1].x - MALLET_R) * W }, { translateY: (table.get().mallets[1].y - MALLET_R) * W }] }));
  const glow = useAnimatedStyle(() => ({ opacity: flash.get() }));
  const goal = { left: (0.5 - GOAL_HALF) * W, width: GOAL_HALF * 2 * W };

  return (
    <View style={styles.centre}>
      <View ref={surface} {...fingers} style={[styles.table, { width: W, height: H, borderRadius: CORNER_R * W }]}>
        <View style={[StyleSheet.absoluteFill, styles.none]}>
          <View style={[styles.mid, { top: H / 2 - 2 }]} />
          <View style={[styles.circle, { width: W * 0.36, height: W * 0.36, left: W * 0.32, top: H / 2 - W * 0.18 }]} />
          <View style={[styles.goal, goal, { top: 0, backgroundColor: PLAYERS[1].color }]} />
          <View style={[styles.goal, goal, { bottom: 0, backgroundColor: PLAYERS[0].color }]} />
          <Text style={[styles.score, { top: H / 2 - 74, right: 18, color: PLAYERS[1].color, transform: [{ rotate: '180deg' }] }]}>{score[1]}</Text>
          <Text style={[styles.score, { top: H / 2 + 14, right: 18, color: PLAYERS[0].color }]}>{score[0]}</Text>
          <Animated.View style={[styles.puck, { width: PUCK_R * 2 * W, height: PUCK_R * 2 * W }, trail]} />
          <Animated.View style={[styles.puck, { width: PUCK_R * 2 * W, height: PUCK_R * 2 * W }, puck]} />
          <Animated.View style={[styles.abs, m0]}><Mallet player={0} size={MALLET_R * 2 * W} /></Animated.View>
          <Animated.View style={[styles.abs, m1]}><Mallet player={1} size={MALLET_R * 2 * W} /></Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: PLAYERS[last].color }, glow]} />
        </View>
      </View>
      <Countdown color={INK} onDone={() => running.set(true)} />
    </View>
  );
}

export const airHockey: GameDef = {
  id: 'hockey',
  title: 'Air Hockey',
  tagline: 'First to five goals',
  rules: ['Sit facing each other. Drag your mallet with one finger in your half.', 'Knock the puck into the goal on the far side.', `First to ${GOALS_TO_WIN} goals wins.`],
  color: '#F4F7FA',
  edge: '#A9B6C4',
  stage: '#26333F',
  onStage: '#FFFFFF',
  Art: ({ size }) => (
    <View style={{ width: size, height: size }}>
      <View style={[styles.abs, { left: size * 0.04, top: size * 0.02 }]}><Mallet player={1} size={size * 0.46} /></View>
      <View style={[styles.abs, { left: size * 0.5, top: size * 0.5 }]}><Mallet player={0} size={size * 0.46} /></View>
      <View style={[styles.puck, { left: size * 0.6, top: size * 0.12, width: size * 0.27, height: size * 0.27 }]} />
    </View>
  ),
  Game: AirHockeyGame,
};

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  none: { pointerEvents: 'none' },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  table: { backgroundColor: '#F4F7FA', overflow: 'hidden', touchAction: 'none' } as object,
  mid: { position: 'absolute', left: 0, right: 0, height: 4, backgroundColor: '#C9D5E0' },
  circle: { position: 'absolute', borderRadius: 999, borderWidth: 4, borderColor: '#C9D5E0' },
  goal: { position: 'absolute', height: 10 },
  score: { position: 'absolute', fontFamily: DISPLAY, fontSize: 52, opacity: 0.45 },
  puck: { position: 'absolute', borderRadius: 999, backgroundColor: '#1C1A24', borderWidth: 4, borderColor: '#4A4756' },
});
