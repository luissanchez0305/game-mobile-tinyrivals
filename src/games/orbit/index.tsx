import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { INNER_RING, MAX_FINAL_SPINS, OUTER_RING, emptyOrbit, isFull, judge, ringOf, rotate, type OrbitBoard } from '../../logic/orbit';
import { other, type Player } from '../../logic/types';
import { buzzWin, tapHeavy, tapLight } from '../../ui/haptics';
import { BODY, DISPLAY, PLAYERS } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import type { GameDef, GameProps } from '../types';
import { Beam, Burst, Rim, Sky } from './Effects';
import { Marble, MarbleFace, ROLL_MS, type MarbleModel } from './Marble';

/** Disc, sunken tracks and direction arrows. Never re-renders during play. */
const Disc = memo(function Disc({ size }: { size: number }) {
  // Drawn on a 400-unit disc. The 4x4 grid is 264 units wide, so a cell is 66.
  const c = (i: number) => 68 + 33 + i * 66;
  const arrows = [OUTER_RING, INNER_RING].flatMap((ring) =>
    ring.map((cell, i) => {
      const n = ring[(i + 1) % ring.length];
      const x = (c(cell % 4) + c(n % 4)) / 2;
      const y = (c(cell >> 2) + c(n >> 2)) / 2;
      const deg = (Math.atan2((n >> 2) - (cell >> 2), (n % 4) - (cell % 4)) * 180) / Math.PI;
      return { x, y, deg };
    }),
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="disc" cx="50%" cy="36%" r="70%">
          <Stop offset="0" stopColor="#4B3A66" />
          <Stop offset="0.65" stopColor="#2A2040" />
          <Stop offset="1" stopColor="#150F24" />
        </RadialGradient>
        <RadialGradient id="cup" cx="50%" cy="62%" r="60%">
          <Stop offset="0" stopColor="#3A2E55" />
          <Stop offset="1" stopColor="#0C0817" />
        </RadialGradient>
      </Defs>
      <Circle cx="200" cy="207" r="192" fill="#07050E" />
      <Circle cx="200" cy="198" r="198" fill="url(#disc)" />
      <Circle cx="200" cy="198" r="196" fill="none" stroke="#8D78B8" strokeWidth="2" opacity="0.55" />
      <Circle cx="200" cy="200" r="172" fill="none" stroke="#0C0817" strokeWidth="3" opacity="0.8" />
      <Rect x={c(0)} y={c(0)} width="198" height="198" rx="20" fill="none" stroke="#0C0817" strokeWidth="34" />
      <Rect x={c(0)} y={c(0)} width="198" height="198" rx="20" fill="none" stroke="#5B4880" strokeWidth="3" />
      <Rect x={c(1)} y={c(1)} width="66" height="66" rx="14" fill="none" stroke="#0C0817" strokeWidth="34" />
      <Rect x={c(1)} y={c(1)} width="66" height="66" rx="14" fill="none" stroke="#5B4880" strokeWidth="3" />
      {Array.from({ length: 16 }, (_, i) => <Circle key={i} cx={c(i % 4)} cy={c(i >> 2)} r="25" fill="url(#cup)" stroke="#6B5694" strokeWidth="1.5" />)}
      {arrows.map((a, i) => <Path key={i} d="M-4 -6 L4 0 L-4 6" transform={`translate(${a.x} ${a.y}) rotate(${a.deg})`} fill="none" stroke="#C9B6F2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
});

type Phase = 'place' | 'press' | 'rolling' | 'over';
interface Fx { id: number; x: number; y: number; color: string }

function OrbitGame({ width, height, starter, onTurn, onFinish }: GameProps) {
  const reduced = useReducedMotion();
  const disc = Math.min(width - 12, height - 150, 560);
  const cell = disc * (66 / 400);
  const origin = disc * (68 / 400);

  const [board, setBoard] = useState<OrbitBoard>(emptyOrbit);
  const [marbles, setMarbles] = useState<MarbleModel[]>([]);
  const [turn, setTurn] = useState<Player>(starter);
  const [phase, setPhase] = useState<Phase>('place');
  const [pending, setPending] = useState<number | null>(null);
  const [bonus, setBonus] = useState(0);
  const [lines, setLines] = useState<(readonly number[])[]>([]);
  const [fx, setFx] = useState<Fx[]>([]);
  const nextId = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const press = useSharedValue(1);
  const shake = useSharedValue(0);
  const flash = useSharedValue(0);
  const heat = useSharedValue(0);
  const phaseClock = useSharedValue(0);
  const speed = useSharedValue(0.1);
  const invite = useSharedValue(0);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (!reduced) phaseClock.set(phaseClock.get() + (speed.get() * Math.min(50, timeSincePreviousFrame ?? 0)) / 1000);
  });
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);
  useEffect(() => onTurn(phase === 'over' ? null : turn), [turn, phase, onTurn]);
  useEffect(() => {
    if (phase === 'press') invite.set(withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.quad) }), -1, true));
    else {
      cancelAnimation(invite);
      invite.set(withTiming(0, { duration: 150 }));
    }
  }, [phase, invite]);

  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const centre = (i: number) => ({ x: origin + ((i % 4) + 0.5) * cell, y: origin + ((i >> 2) + 0.5) * cell });

  const place = (i: number) => {
    if (phase !== 'place' && phase !== 'press') return;
    if (board[i] !== null) return;
    tapLight();
    const { ring, index } = ringOf(i);
    const id = nextId.current++;
    // Until the board is pressed, tapping another cell moves the marble there.
    setMarbles((m) => [...m.filter((x) => x.id !== pending), { id, player: turn, ring, step: index }]);
    setPending(id);
    setPhase('press');
    setFx((f) => [...f.slice(-3), { id, ...centre(i), color: turn === 0 ? '#FF8A4A' : '#4FD2FF' }]);
  };

  const roll = (from: OrbitBoard, spinsUsed: number) => {
    setPhase('rolling');
    tapHeavy();
    press.set(withSequence(...([[0.93, 90], [1.03, 130], [0.99, 120], [1, 110]] as const).map(([to, duration]) => withTiming(to, { duration }))));
    flash.set(withSequence(withTiming(0.5, { duration: 70 }), withTiming(0, { duration: 420 })));
    heat.set(withSequence(withTiming(1, { duration: 100 }), withTiming(0, { duration: ROLL_MS + 250 })));
    speed.set(withSequence(withTiming(0.9, { duration: 120 }), withTiming(0.1, { duration: ROLL_MS + 500 })));
    const next = rotate(from);
    setBoard(next);
    setMarbles((m) => m.map((x) => ({ ...x, step: x.step + 1 })));
    later(ROLL_MS + 60, () => {
      tapLight();
      const result = judge(next);
      if (result.winner !== null) {
        setLines(result.lines);
        setPhase('over');
        buzzWin();
        speed.set(withTiming(0.55, { duration: 300 }));
        flash.set(withSequence(withTiming(0.85, { duration: 80 }), withTiming(0, { duration: 700 })));
        if (!reduced) shake.set(withSequence(...[9, -8, 6, -5, 3, 0].map((v) => withTiming(v, { duration: 55 }))));
        later(150, () => onFinish(result.winner!));
      } else if (!isFull(next)) {
        setTurn(other(turn));
        setPhase('place');
      } else if (spinsUsed < MAX_FINAL_SPINS) {
        setBonus(spinsUsed + 1);
        later(520, () => roll(next, spinsUsed + 1));
      } else {
        setPhase('over');
        onFinish('draw');
      }
    });
  };

  const pressBoard = () => {
    if (phase !== 'press' || pending === null) return;
    const mine = marbles.find((m) => m.id === pending)!;
    const ring = mine.ring === 0 ? OUTER_RING : INNER_RING;
    const next = [...board];
    next[ring[mine.step % ring.length]] = turn;
    setPending(null);
    roll(next, 0);
  };

  const discStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }, { scale: press.get() }] }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.get() }));
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + invite.get() * 0.22 }], opacity: 0.55 + invite.get() * 0.45 }));
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + invite.get() * 0.045 }] }));

  const me = PLAYERS[turn];
  const cellOf = (m: MarbleModel) => (m.ring === 0 ? OUTER_RING[m.step % 12] : INNER_RING[m.step % 4]);
  const winCells = lines.flat();
  const inHand = 8 - marbles.filter((m) => m.player === turn).length;
  const knob = cell * 0.5;
  const message =
    bonus > 0 && phase !== 'over' ? `Board full! Bonus spin ${bonus} of ${MAX_FINAL_SPINS}` : phase === 'place' ? `${me.name}, place a marble` : phase === 'press' ? 'Press to roll, or move your marble' : ' ';

  return (
    <View style={styles.root}>
      <Sky width={width} height={height} still={reduced} />
      <Animated.View style={[{ width: disc, height: disc }, discStyle]}>
        <Disc size={disc} />
        <Rim radius={disc / 2} phase={phaseClock} heat={heat} mode={phase === 'over' && lines.length ? 'win' : phase === 'press' ? 'armed' : 'idle'} tint={me.color} />
        <View style={{ position: 'absolute', left: origin, top: origin, width: cell * 4, height: cell * 4 }}>
          {marbles.map((m) => {
            const at = cellOf(m);
            const winning = winCells.includes(at);
            return <Marble key={m.id} model={m} cell={cell} winning={winning} dimmed={lines.length > 0 && !winning} order={Math.max(0, winCells.indexOf(at) % 4)} />;
          })}
          {board.map((c, i) => (
            <Pressable
              key={i}
              onPress={() => place(i)}
              accessibilityRole="button"
              accessibilityLabel={`Row ${(i >> 2) + 1}, column ${(i % 4) + 1}, ${c === null ? 'empty' : PLAYERS[c].name}`}
              style={{ position: 'absolute', left: (i % 4) * cell, top: (i >> 2) * cell, width: cell, height: cell }}
            />
          ))}
        </View>
        {fx.map((f) => <Burst key={f.id} x={f.x} y={f.y} size={cell * 1.25} color={f.color} />)}
        {lines.map((l, i) => <Beam key={i} from={centre(l[0])} to={centre(l[3])} thickness={cell * 0.16} />)}
        {winCells.map((c, i) => <Burst key={`w${i}`} {...centre(c)} size={cell * 1.9} color={['#FF3B5C', '#FFE14D', '#3DDC84', '#25C5FF'][i % 4]} sparks={16} delay={i * 90} />)}
        <Animated.View style={[{ position: 'absolute', left: disc / 2 - knob / 2, top: disc / 2 - knob / 2 }, knobStyle]}>
          <Pressable onPress={pressBoard} hitSlop={4} accessibilityLabel="Press the board" style={[styles.knob, { width: knob, height: knob, borderRadius: knob, backgroundColor: phase === 'press' ? me.color : '#6B5694', boxShadow: `0 0 ${phase === 'press' ? 18 : 4}px ${me.color}` }]} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.flash, { borderRadius: disc }, flashStyle]} />
      </Animated.View>

      <View style={styles.panel}>
        <Text style={styles.message}>{message}</Text>
        {phase === 'over' ? null : (
          <Animated.View style={[styles.row, buttonStyle]}>
            <View style={styles.hand} accessibilityLabel={`${inHand} marbles left`}>
              <MarbleFace player={turn} size={30} />
              <Text style={styles.count}>{inHand}</Text>
            </View>
            <ToyButton label="Press!" onPress={pressBoard} disabled={phase !== 'press'} color={me.color} edge={me.dark} textColor="#fff" size={26} style={{ minWidth: 170 }} />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

function Art({ size }: { size: number }) {
  const reduced = useReducedMotion();
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!reduced) spin.set(withRepeat(withTiming(-360, { duration: 14_000, easing: Easing.linear }), -1));
  }, [spin, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get()}deg` }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ rotate: `${-spin.get()}deg` }] }));
  const ball = size * 0.2;
  const spot = useCallback((n: number, of: number, r: number) => {
    const a = (n / of) * Math.PI * 2;
    return { position: 'absolute' as const, left: size / 2 + Math.cos(a) * r * size - ball / 2, top: size / 2 + Math.sin(a) * r * size - ball / 2 };
  }, [size, ball]);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Circle cx="50" cy="50" r="50" fill="#2A2040" />
        <Circle cx="50" cy="50" r="36" fill="none" stroke="#5B4880" strokeWidth="2" strokeDasharray="3 4" />
        <Circle cx="50" cy="50" r="14" fill="none" stroke="#5B4880" strokeWidth="2" strokeDasharray="3 4" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        {[0, 1, 0, 0, 1, 1, 0, 1].map((p, i) => (
          <Animated.View key={i} style={[spot(i, 8, 0.36), back]}><MarbleFace player={p as Player} size={ball} /></Animated.View>
        ))}
        {[1, 0].map((p, i) => <Animated.View key={`i${i}`} style={[spot(i, 2, 0.14), back]}><MarbleFace player={p as Player} size={ball} /></Animated.View>)}
      </Animated.View>
    </View>
  );
}

export const orbit: GameDef = {
  id: 'roll-four',
  title: 'Roll Four',
  tagline: 'Every move turns the whole board',
  rules: [
    'Take turns placing a marble in any empty cup.',
    'Then press the board. Every marble rolls one cup counterclockwise, on both rings.',
    'First to have four of their marbles in a straight line after a roll wins. Rows, columns and diagonals count.',
    'If both players line up four on the same roll, it is a draw.',
    `If the board fills up, it rolls up to ${MAX_FINAL_SPINS} more times on its own to look for a winner.`,
  ],
  color: '#17111F',
  edge: '#000000',
  stage: '#0D0A14',
  onStage: '#FFFFFF',
  resultDelay: 2000,
  Art,
  Game: OrbitGame,
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flash: { backgroundColor: '#fff', pointerEvents: 'none' },
  knob: { borderWidth: 2, borderColor: 'rgba(255,255,255,.7)' },
  panel: { height: 120, alignItems: 'center', justifyContent: 'center', gap: 8 },
  message: { fontFamily: BODY, fontSize: 17, color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  hand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontFamily: DISPLAY, fontSize: 24, color: '#fff' },
});
