import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { findRun, type Cells } from '../logic/lines';
import { other, type Player } from '../logic/types';
import { buzzWin, tapLight } from '../ui/haptics';
import { PLAYERS } from '../ui/theme';
import { Mark, Pop } from './marks';
import type { GameDef, GameProps } from './types';

function TicTacToeGame({ width, height, starter, onTurn, onFinish }: GameProps) {
  const [cells, setCells] = useState<Cells>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<Player>(starter);
  const run = findRun(cells, 3, 3, 3);
  const over = run !== null || cells.every((c) => c !== null);
  useEffect(() => onTurn(over ? null : turn), [turn, over, onTurn]);

  const size = Math.min(width - 32, height - 32, 460);
  const cell = (size - 24) / 3;
  const play = (i: number) => {
    if (over || cells[i] !== null) return;
    const next = cells.map((c, k) => (k === i ? turn : c));
    setCells(next);
    setTurn(other(turn));
    const won = findRun(next, 3, 3, 3);
    if (won) {
      buzzWin();
      onFinish(won.player);
    } else {
      tapLight();
      if (next.every((c) => c !== null)) onFinish('draw');
    }
  };
  return (
    <View style={styles.centre}>
      <View style={[styles.grid, { width: size }]}>
        {cells.map((c, i) => {
          const win = run?.cells.includes(i);
          return (
            <Pressable key={i} onPress={() => play(i)} accessibilityRole="button" accessibilityLabel={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, ${c === null ? 'empty' : PLAYERS[c].name}`}
              style={({ pressed }) => [styles.cell, { width: cell, height: cell, backgroundColor: win ? PLAYERS[run!.player].light : pressed ? '#FFF1F6' : '#fff' }]}>
              {c !== null ? <Pop><Mark player={c} size={cell * 0.86} /></Pop> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const ticTacToe: GameDef = {
  id: 'tictactoe',
  title: 'Tic-Tac-Toe',
  tagline: 'Three in a row',
  rules: ['Take turns marking a square.', 'Three of your marks in a row, column or diagonal wins.'],
  color: '#FF8FB5',
  edge: '#C2487A',
  stage: '#FF8FB5',
  onStage: '#1C1A24',
  Art: ({ size }) => (
    <View style={[styles.grid, { width: size * 0.92, gap: 4 }]}>
      {([0, 1, null, null, 0, 1, 1, null, 0] as const).map((p, i) => (
        <View key={i} style={[styles.cell, { borderRadius: 7, width: size * 0.27, height: size * 0.27 }]}>{p !== null ? <Mark player={p} size={size * 0.24} /> : null}</View>
      ))}
    </View>
  ),
  Game: TicTacToeGame,
};

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { backgroundColor: '#fff', borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
