import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { shuffle } from '../logic/shuffle';
import { other, type Player } from '../logic/types';
import { buzzWin, tapHeavy, tapLight } from '../ui/haptics';
import { DISPLAY, PLAYERS } from '../ui/theme';
import type { GameDef, GameProps } from './types';

const SYMBOLS: { name: string; color: string; d: string }[] = [
  { name: 'star', color: '#F5A800', d: 'M50 8 L62 38 L94 40 L69 60 L78 92 L50 74 L22 92 L31 60 L6 40 L38 38 Z' },
  { name: 'heart', color: '#F9423A', d: 'M50 88 C10 58 6 38 12 26 C20 10 42 12 50 30 C58 12 80 10 88 26 C94 38 90 58 50 88 Z' },
  { name: 'moon', color: '#7C55C2', d: 'M62 10 A42 42 0 1 0 90 64 A34 34 0 0 1 62 10 Z' },
  { name: 'drop', color: '#1E9BF0', d: 'M50 6 C66 34 80 48 80 64 A30 30 0 0 1 20 64 C20 48 34 34 50 6 Z' },
  { name: 'bolt', color: '#FF7A1F', d: 'M58 6 L20 56 L46 56 L38 94 L80 40 L54 40 Z' },
  { name: 'clover', color: '#2BA84A', d: 'M46 60 A20 20 0 1 1 32 32 A20 20 0 1 1 68 32 A20 20 0 1 1 54 60 L60 92 L40 92 Z' },
  { name: 'diamond', color: '#12B5B0', d: 'M28 14 L72 14 L94 40 L50 92 L6 40 Z' },
  { name: 'flower', color: '#FF5FA2', d: 'M50 34 A16 16 0 1 1 66 50 A16 16 0 1 1 50 66 A16 16 0 1 1 34 50 A16 16 0 1 1 50 34 Z' },
  { name: 'house', color: '#A0522D', d: 'M50 10 L92 46 L80 46 L80 90 L58 90 L58 64 L42 64 L42 90 L20 90 L20 46 L8 46 Z' },
  { name: 'cross', color: '#1C1A24', d: 'M36 8 L64 8 L64 36 L92 36 L92 64 L64 64 L64 92 L36 92 L36 64 L8 64 L8 36 L36 36 Z' },
];

function Card({ symbol, up, owner, w, h, index, onPress }: { symbol: number; up: boolean; owner: Player | null; w: number; h: number; index: number; onPress: () => void }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(up ? 1 : 0, { duration: 260 }));
  }, [t, up]);
  const front = useAnimatedStyle(() => ({ opacity: t.get() > 0.5 ? 1 : 0, transform: [{ perspective: 600 }, { rotateY: `${180 + t.get() * 180}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: t.get() > 0.5 ? 0 : 1, transform: [{ perspective: 600 }, { rotateY: `${t.get() * 180}deg` }] }));
  const s = SYMBOLS[symbol];
  const icon = Math.min(w, h) * 0.62;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={up ? `Card ${index + 1}, ${s.name}` : `Card ${index + 1}, face down`} style={{ width: w, height: h }}>
      <Animated.View style={[styles.face, { backgroundColor: '#1F5F8B' }, back]}><Text style={styles.q}>?</Text></Animated.View>
      <Animated.View style={[styles.face, { backgroundColor: owner === null ? '#fff' : PLAYERS[owner].light, borderColor: owner === null ? '#fff' : PLAYERS[owner].color }, front]}>
        <Svg width={icon} height={icon} viewBox="0 0 100 100"><Path d={s.d} fill={s.color} /></Svg>
      </Animated.View>
    </Pressable>
  );
}

const COLS = 4;
const ROWS = 5;

function MemoryGame({ width, height, starter, onTurn, onFinish }: GameProps) {
  const [deck] = useState(() => shuffle([...SYMBOLS.keys(), ...SYMBOLS.keys()]));
  const [owner, setOwner] = useState<(Player | null)[]>(() => Array(deck.length).fill(null));
  const [open, setOpen] = useState<number[]>([]);
  const [turn, setTurn] = useState<Player>(starter);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const over = owner.every((o) => o !== null);
  useEffect(() => onTurn(over ? null : turn), [turn, over, onTurn]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const gap = 10;
  const h = Math.min((height - 100 - gap * ROWS) / ROWS, ((width - 32) / COLS) * 1.25, 130);
  const w = Math.min((width - 32 - gap * (COLS - 1)) / COLS, h);
  const pairs = (p: Player) => owner.filter((o) => o === p).length / 2;

  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || owner[i] !== null) return;
    tapLight();
    const now = [...open, i];
    setOpen(now);
    if (now.length < 2) return;
    if (deck[now[0]] === deck[now[1]]) {
      const next = owner.map((o, k) => (now.includes(k) ? turn : o));
      timer.current = setTimeout(() => {
        tapHeavy();
        setOwner(next);
        setOpen([]);
        if (next.every((o) => o !== null)) {
          buzzWin();
          const d = next.filter((o) => o === 0).length - next.filter((o) => o === 1).length;
          onFinish(d === 0 ? 'draw' : d > 0 ? 0 : 1);
        }
      }, 380);
    } else {
      timer.current = setTimeout(() => {
        setOpen([]);
        setTurn(other(turn));
      }, 950);
    }
  };
  return (
    <View style={styles.centre}>
      <View style={{ width: w * COLS + gap * (COLS - 1), flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {deck.map((s, i) => <Card key={i} index={i} symbol={s} up={open.includes(i) || owner[i] !== null} owner={owner[i]} w={w} h={h} onPress={() => flip(i)} />)}
      </View>
      <View style={styles.tally}>{([0, 1] as const).map((p) => <Text key={p} style={[styles.count, { color: PLAYERS[p].dark }]}>{pairs(p)}</Text>)}</View>
    </View>
  );
}

export const memory: GameDef = {
  id: 'memory',
  title: 'Memory Match',
  tagline: 'Remember the pairs',
  rules: ['Flip two cards on your turn.', 'A matching pair is yours, and you go again.', 'Most pairs at the end wins.'],
  color: '#7FD6C2',
  edge: '#2F8D79',
  stage: '#7FD6C2',
  onStage: '#1C1A24',
  Art: ({ size }) => (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {[1, 0].map((s, i) => (
        <View key={s} style={{ position: 'absolute', left: size * (0.06 + i * 0.36), top: size * (0.1 + i * 0.1), width: size * 0.5, height: size * 0.66, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${-10 + i * 20}deg` }], boxShadow: '0 3px 0 rgba(28,26,36,.25)' }}>
          <Svg width={size * 0.34} height={size * 0.34} viewBox="0 0 100 100"><Path d={SYMBOLS[s].d} fill={SYMBOLS[s].color} /></Svg>
        </View>
      ))}
    </View>
  ),
  Game: MemoryGame,
};

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  face: { ...StyleSheet.absoluteFill, borderRadius: 14, borderWidth: 4, borderColor: '#17496B', alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden' },
  q: { fontFamily: DISPLAY, fontSize: 32, color: '#9ED4F5' },
  tally: { flexDirection: 'row', gap: 48, marginTop: 16 },
  count: { fontFamily: DISPLAY, fontSize: 38 },
});
