import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { REVERSI_SIZE as N, count, legalMoves, nextReversi, playReversi, reversiWinner, startReversi } from '../logic/reversi';
import type { Player } from '../logic/types';
import { buzzWin, tapHeavy } from '../ui/haptics';
import { BODY, DISPLAY, PLAYERS } from '../ui/theme';
import type { GameDef, GameProps } from './types';

function Disc({ player, size, delay }: { player: Player; size: number; delay: number }) {
  const side = useSharedValue<number>(player);
  const drop = useSharedValue(0);
  useEffect(() => {
    drop.set(withTiming(1, { duration: 180 }));
  }, [drop]);
  useEffect(() => {
    side.set(withDelay(delay, withTiming(player, { duration: 380 })));
  }, [side, player, delay]);
  const style = useAnimatedStyle(() => {
    const s = side.get();
    return {
      backgroundColor: interpolateColor(s, [0, 0.49, 0.51, 1], [PLAYERS[0].color, PLAYERS[0].dark, PLAYERS[1].dark, PLAYERS[1].color]),
      transform: [{ scale: (0.5 + drop.get() * 0.5) * (1 + 0.18 * Math.sin(Math.PI * s)) }, { scaleX: Math.max(0.06, Math.abs(Math.cos(Math.PI * s))) }],
    };
  });
  return <Animated.View style={[{ width: size, height: size, borderRadius: size, borderWidth: size * 0.09, borderColor: 'rgba(255,255,255,.35)' }, style]} />;
}

function ReversiGame({ width, height, starter, onTurn, onFinish }: GameProps) {
  const [board, setBoard] = useState(startReversi);
  const [turn, setTurn] = useState<Player | null>(starter);
  const [last, setLast] = useState<number | null>(null);
  const [passed, setPassed] = useState<Player | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => onTurn(turn), [turn, onTurn]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const size = Math.min(width - 28, height - 130, 500);
  const cell = (size - 12) / N;
  const legal = turn === null ? [] : legalMoves(board, turn);

  const play = (i: number) => {
    if (turn === null || !legal.includes(i)) return;
    tapHeavy();
    const next = playReversi(board, i, turn);
    const then = nextReversi(next, turn);
    setBoard(next);
    setLast(i);
    setPassed(then === turn ? (turn === 0 ? 1 : 0) : null);
    setTurn(then);
    if (then === null) {
      timer.current = setTimeout(() => {
        buzzWin();
        onFinish(reversiWinner(next));
      }, 700);
    }
  };
  return (
    <View style={styles.centre}>
      <View style={[styles.board, { width: size, height: size }]}>
        {board.map((c, i) => {
          const d = last === null ? 0 : Math.max(Math.abs((i % N) - (last % N)), Math.abs(Math.floor(i / N) - Math.floor(last / N)));
          return (
            <Pressable key={i} onPress={() => play(i)} accessibilityRole="button" accessibilityLabel={`Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}, ${c === null ? (legal.includes(i) ? 'can play' : 'empty') : PLAYERS[c].name}`} style={{ width: cell, height: cell, padding: 2 }}>
              <View style={[styles.cell, i === last && { backgroundColor: '#1F8A5F' }]}>
                {c !== null ? <Disc player={c} size={cell * 0.76} delay={d * 70} /> : legal.includes(i) ? <View style={{ width: cell * 0.26, height: cell * 0.26, borderRadius: cell, backgroundColor: PLAYERS[turn!].light }} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.tally}>{([0, 1] as const).map((p) => <Text key={p} style={[styles.count, { color: PLAYERS[p].light }]}>{count(board, p)}</Text>)}</View>
      <Text style={styles.note}>{passed !== null && turn !== null ? `${PLAYERS[passed].name} has no move, ${PLAYERS[turn].name} goes again` : ' '}</Text>
    </View>
  );
}

export const reversi: GameDef = {
  id: 'reversi',
  title: 'Reversi',
  tagline: 'Trap them, flip them',
  rules: ['Place a disc so it traps a line of the other colour between two of yours. Dots show where you can play.', 'Every trapped disc flips to your colour.', 'If you cannot move, your turn is skipped. Most discs at the end wins.'],
  color: '#2BB67D',
  edge: '#14684A',
  stage: '#0F4A35',
  onStage: '#FFFFFF',
  Art: ({ size }) => (
    <View style={{ width: size * 0.81 + 15, flexDirection: 'row', flexWrap: 'wrap', gap: 3, padding: 4, borderRadius: 12, backgroundColor: '#0B3526' }}>
      {([null, 0, null, 1, 0, 1, 0, null, 1] as const).map((p, i) => (
        <View key={i} style={{ width: size * 0.27, height: size * 0.27, borderRadius: 6, backgroundColor: '#17704E', alignItems: 'center', justifyContent: 'center' }}>
          {p !== null ? <View style={{ width: size * 0.21, height: size * 0.21, borderRadius: size, backgroundColor: PLAYERS[p].color, borderWidth: 3, borderColor: 'rgba(255,255,255,.35)' }} /> : null}
        </View>
      ))}
    </View>
  ),
  Game: ReversiGame,
};

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  board: { flexDirection: 'row', flexWrap: 'wrap', padding: 6, borderRadius: 18, backgroundColor: '#0B3526' },
  cell: { flex: 1, borderRadius: 8, backgroundColor: '#17704E', alignItems: 'center', justifyContent: 'center' },
  tally: { flexDirection: 'row', gap: 48, marginTop: 14 },
  count: { fontFamily: DISPLAY, fontSize: 38 },
  note: { fontFamily: BODY, fontSize: 15, color: '#fff' },
});
