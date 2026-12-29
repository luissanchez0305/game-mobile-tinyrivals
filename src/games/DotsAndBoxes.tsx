import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DOTS, dotsWinner, drawEdge, hEdge, startDots, vEdge } from '../logic/dots';
import type { Player } from '../logic/types';
import { buzzWin, tapHeavy, tapLight } from '../ui/haptics';
import { DISPLAY, PLAYERS } from '../ui/theme';
import { Pop } from './marks';
import type { GameDef, GameProps } from './types';

function DotsGame({ width, height, starter, onTurn, onFinish }: GameProps) {
  const [s, setS] = useState(() => startDots(starter));
  const over = dotsWinner(s) !== null;
  useEffect(() => onTurn(over ? null : s.turn), [s.turn, over, onTurn]);
  const size = Math.min(width - 56, height - 110, 460);
  const gap = size / DOTS;
  const thick = 12;
  const mine = (p: Player) => s.boxes.filter((b) => b === p).length;

  const play = (edge: number) => {
    if (s.edges[edge] !== null) return;
    const next = drawEdge(s, edge);
    setS(next);
    if (mine(0) + mine(1) < next.boxes.filter((b) => b !== null).length) tapHeavy();
    else tapLight();
    const w = dotsWinner(next);
    if (w !== null) {
      buzzWin();
      onFinish(w);
    }
  };
  const line = (edge: number, horizontal: boolean, r: number, c: number) => {
    const owner = s.edges[edge];
    // The touch area is much fatter than the line, and stops short of the dots so neighbours do not overlap.
    const reach = gap * 0.5;
    const box = horizontal
      ? { left: c * gap + thick, top: r * gap - reach / 2, width: gap - thick * 2, height: reach }
      : { left: c * gap - reach / 2, top: r * gap + thick, width: reach, height: gap - thick * 2 };
    return (
      <Pressable key={edge} onPress={() => play(edge)} disabled={owner !== null} accessibilityRole="button" accessibilityLabel={`${horizontal ? 'Horizontal' : 'Vertical'} line, row ${r + 1}, column ${c + 1}${owner === null ? '' : ', drawn'}`} style={[styles.edge, box]}>
        {({ pressed }) => (
          <View style={{ width: horizontal ? gap - 6 : thick, height: horizontal ? thick : gap - 6, borderRadius: thick, backgroundColor: owner !== null ? PLAYERS[owner].color : pressed ? PLAYERS[s.turn].light : 'rgba(28,26,36,.13)' }} />
        )}
      </Pressable>
    );
  };
  return (
    <View style={styles.centre}>
      <View style={{ width: size, height: size }}>
        {s.boxes.map((b, i) => b === null ? null : (
          <Pop key={i} style={{ position: 'absolute', left: (i % DOTS) * gap + 9, top: Math.floor(i / DOTS) * gap + 9, width: gap - 18, height: gap - 18, borderRadius: 14, backgroundColor: PLAYERS[b].color }}>{null}</Pop>
        ))}
        {Array.from({ length: DOTS + 1 }, (_, r) => Array.from({ length: DOTS }, (_, c) => line(hEdge(r, c), true, r, c)))}
        {Array.from({ length: DOTS }, (_, r) => Array.from({ length: DOTS + 1 }, (_, c) => line(vEdge(r, c), false, r, c)))}
        {Array.from({ length: (DOTS + 1) ** 2 }, (_, i) => (
          <View key={i} style={[styles.dot, { left: (i % (DOTS + 1)) * gap - 9, top: Math.floor(i / (DOTS + 1)) * gap - 9 }]} />
        ))}
      </View>
      <View style={styles.tally}>
        {([0, 1] as const).map((p) => <Text key={p} style={[styles.count, { color: PLAYERS[p].dark }]}>{mine(p)}</Text>)}
      </View>
    </View>
  );
}

export const dotsAndBoxes: GameDef = {
  id: 'dots',
  title: 'Dots & Boxes',
  tagline: 'Close it to claim it',
  rules: ['Take turns drawing a line between two dots.', 'Close the fourth side of a box to claim it and go again.', 'Most boxes at the end wins.'],
  color: '#C9A7FF',
  edge: '#7C55C2',
  stage: '#E6D8FF',
  onStage: '#1C1A24',
  Art: ({ size }) => {
    const g = size * 0.4;
    const o = size * 0.1;
    return (
      <View style={{ width: size, height: size }}>
        <View style={{ position: 'absolute', left: o + 6, top: o + 6, width: g - 12, height: g - 12, borderRadius: 8, backgroundColor: PLAYERS[0].color }} />
        <View style={{ position: 'absolute', left: o + g + 6, top: o + g + 6, width: g - 12, height: g - 12, borderRadius: 8, backgroundColor: PLAYERS[1].color }} />
        {[[0, 0, 1], [0, 1, 1], [0, 0, 0], [1, 0, 0], [1, 1, 1], [1, 2, 1], [1, 1, 0], [2, 1, 0]].map(([c, r, h], i) => (
          <View key={i} style={{ position: 'absolute', left: o + c * g - 3, top: o + r * g - 3, width: h ? g : 6, height: h ? 6 : g, backgroundColor: '#1C1A24' }} />
        ))}
        {Array.from({ length: 9 }, (_, i) => <View key={i} style={{ position: 'absolute', left: o + (i % 3) * g - 7, top: o + Math.floor(i / 3) * g - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: '#1C1A24' }} />)}
      </View>
    );
  },
  Game: DotsGame,
};

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  edge: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: '#1C1A24', pointerEvents: 'none' },
  tally: { flexDirection: 'row', gap: 48, marginTop: 26 },
  count: { fontFamily: DISPLAY, fontSize: 40 },
});
