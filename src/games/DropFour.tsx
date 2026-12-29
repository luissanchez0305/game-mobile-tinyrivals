import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Mask, Rect, Circle } from 'react-native-svg';
import { dropRow, findRun, type Cells } from '../logic/lines';
import { other, type Player } from '../logic/types';
import { buzzWin, tapHeavy } from '../ui/haptics';
import { PLAYERS } from '../ui/theme';
import type { GameDef, GameProps } from './types';

const ROWS = 6;
const COLS = 7;

function Disc({ player, row, col, cell, win }: { player: Player; row: number; col: number; cell: number; win: boolean }) {
  const y = useSharedValue(-cell * 1.2);
  useEffect(() => {
    y.set(withTiming(row * cell, { duration: 260 + row * 90, easing: Easing.bounce }));
  }, [y, row, cell]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const c = PLAYERS[player];
  return (
    <Animated.View style={[{ position: 'absolute', left: col * cell, width: cell, height: cell, padding: cell * 0.06 }, style]}>
      <View style={{ flex: 1, borderRadius: cell, backgroundColor: c.color, borderWidth: cell * 0.1, borderColor: win ? '#fff' : c.dark }} />
    </Animated.View>
  );
}

function DropFourGame({ width, height, starter, onTurn, onFinish }: GameProps) {
  const [cells, setCells] = useState<Cells>(() => Array(ROWS * COLS).fill(null));
  const [turn, setTurn] = useState<Player>(starter);
  const run = findRun(cells, ROWS, COLS, 4);
  const over = run !== null || cells.every((c) => c !== null);
  useEffect(() => onTurn(over ? null : turn), [turn, over, onTurn]);
  const cell = Math.min((width - 40) / COLS, (height - 60) / ROWS, 76);
  const w = cell * COLS;
  const h = cell * ROWS;

  const play = (col: number) => {
    if (over) return;
    const row = dropRow(cells, ROWS, COLS, col);
    if (row < 0) return;
    const next = cells.map((c, k) => (k === row * COLS + col ? turn : c));
    setCells(next);
    setTurn(other(turn));
    tapHeavy();
    const won = findRun(next, ROWS, COLS, 4);
    if (won) {
      buzzWin();
      onFinish(won.player);
    } else if (next.every((c) => c !== null)) onFinish('draw');
  };

  return (
    <View style={styles.centre}>
      <View style={[styles.frame, { width: w + 20, height: h + 20 }]}>
        <View style={{ width: w, height: h, overflow: 'hidden', backgroundColor: '#8A5A00' }}>
          {cells.map((c, i) => (c === null ? null : <Disc key={i} player={c} row={Math.floor(i / COLS)} col={i % COLS} cell={cell} win={!!run?.cells.includes(i)} />))}
          <Svg width={w} height={h} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
            <Defs>
              <Mask id="holes" x="0" y="0" width={w} height={h} maskUnits="userSpaceOnUse">
                <Rect width={w} height={h} fill="#fff" />
                {cells.map((_, i) => <Circle key={i} cx={((i % COLS) + 0.5) * cell} cy={(Math.floor(i / COLS) + 0.5) * cell} r={cell * 0.4} fill="#000" />)}
              </Mask>
            </Defs>
            <Rect width={w} height={h} fill="#FFC933" mask="url(#holes)" />
          </Svg>
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            {Array.from({ length: COLS }, (_, c) => (
              <Pressable key={c} onPress={() => play(c)} accessibilityRole="button" accessibilityLabel={`Drop in column ${c + 1}`} style={({ pressed }) => ({ flex: 1, backgroundColor: pressed ? 'rgba(255,255,255,.25)' : 'transparent' })} />
            ))}
          </View>
        </View>
      </View>
      <View style={[styles.foot, { width: w + 60 }]} />
    </View>
  );
}

export const dropFour: GameDef = {
  id: 'dropfour',
  title: 'Drop Four',
  tagline: 'Stack and connect',
  rules: ['Tap a column to drop a disc into it.', 'Four of your discs in a row, column or diagonal wins.'],
  color: '#46C7E8',
  edge: '#1B7F9C',
  stage: '#46C7E8',
  onStage: '#1C1A24',
  Art: ({ size }) => (
    <View style={{ width: size * 0.94, padding: size * 0.05, borderRadius: 14, backgroundColor: '#FFC933', flexDirection: 'row', flexWrap: 'wrap', gap: size * 0.03 }}>
      {([null, null, null, 0, null, null, 0, 1, null, 0, 1, 1, 0, 1, 0, 1] as const).map((p, i) => (
        <View key={i} style={{ width: size * 0.185, height: size * 0.185, borderRadius: size, backgroundColor: p === null ? '#8A5A00' : PLAYERS[p].color }} />
      ))}
    </View>
  ),
  Game: DropFourGame,
};

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { backgroundColor: '#FFC933', borderRadius: 20, padding: 10 },
  foot: { height: 16, borderRadius: 8, backgroundColor: '#C98F00', marginTop: -4 },
});
