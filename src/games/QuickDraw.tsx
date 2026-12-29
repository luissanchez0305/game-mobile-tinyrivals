import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { other, type Player } from '../logic/types';
import { buzzBad, buzzWin, tapHeavy } from '../ui/haptics';
import { BODY, DISPLAY, INK, PLAYERS } from '../ui/theme';
import { Halves } from './Halves';
import type { GameDef, GameProps } from './types';

const POINTS_TO_WIN = 3;
type Stage = { kind: 'wait' } | { kind: 'go' } | { kind: 'point'; to: Player; early: boolean; ms: number };

function QuickDrawGame({ onFinish }: GameProps) {
  const [stage, setStage] = useState<Stage>({ kind: 'wait' });
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const shownAt = useRef(0);
  // Decides ties inside one frame: only the first tap of a round may score.
  const locked = useRef(false);

  useEffect(() => {
    if (stage.kind === 'go') {
      shownAt.current = performance.now();
      return;
    }
    if (stage.kind === 'point' && Math.max(...score) >= POINTS_TO_WIN) return;
    const id = setTimeout(
      () => {
        if (stage.kind === 'wait') {
          tapHeavy();
          setStage({ kind: 'go' });
        } else {
          locked.current = false;
          setStage({ kind: 'wait' });
        }
      },
      stage.kind === 'wait' ? 1500 + Math.random() * 3000 : 1700,
    );
    return () => clearTimeout(id);
  }, [stage, score]);

  const tap = (p: Player) => {
    if (stage.kind === 'point' || locked.current) return;
    locked.current = true;
    const early = stage.kind === 'wait';
    const to = early ? other(p) : p;
    const next: [number, number] = to === 0 ? [score[0] + 1, score[1]] : [score[0], score[1] + 1];
    if (early) buzzBad();
    else tapHeavy();
    setScore(next);
    setStage({ kind: 'point', to, early, ms: Math.round(performance.now() - shownAt.current) });
    if (next[to] >= POINTS_TO_WIN) {
      buzzWin();
      onFinish(to);
    }
  };
  const color = (p: Player) => (stage.kind === 'go' ? '#37D67A' : stage.kind === 'point' ? (stage.to === p ? PLAYERS[p].color : '#4A4756') : PLAYERS[p].dark);
  const text = (p: Player): [string, string] => {
    if (stage.kind === 'wait') return ['Wait...', 'Tap when it turns green'];
    if (stage.kind === 'go') return ['Tap!', ' '];
    if (stage.to === p) return ['Point!', stage.early ? 'They jumped early' : `${stage.ms} ms`];
    return stage.early ? ['Too early!', 'Wait for green'] : ['Too slow', ' '];
  };
  return (
    <Halves onTap={tap} label="tap" color={color}>
      {(p) => {
        const [big, small] = text(p);
        const c = stage.kind === 'go' ? INK : '#fff';
        return (
          <>
            <Text style={[styles.big, { color: c }]}>{big}</Text>
            <Text style={[styles.small, { color: c }]}>{small}</Text>
            <View style={styles.pips} accessibilityLabel={`${score[p]} of ${POINTS_TO_WIN} points`}>
              {Array.from({ length: POINTS_TO_WIN }, (_, i) => <View key={i} style={[styles.pip, { borderColor: c, backgroundColor: i < score[p] ? c : 'transparent' }]} />)}
            </View>
          </>
        );
      }}
    </Halves>
  );
}

export const quickDraw: GameDef = {
  id: 'quick',
  title: 'Quick Tap',
  tagline: 'Wait for green',
  rules: ['Sit facing each other. When the screen turns green, tap your half first to score.', 'Tap too early and the other player gets the point.', `First to ${POINTS_TO_WIN} points wins.`],
  color: '#37D67A',
  edge: '#16874A',
  stage: '#1C1A24',
  onStage: '#FFFFFF',
  Art: ({ size }) => (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="56" r="40" fill="#fff" stroke="#1C1A24" strokeWidth="7" />
      <Path d="M42 4 H58 V14 H42 Z M80 14 L90 24" fill="#1C1A24" stroke="#1C1A24" strokeWidth="6" strokeLinecap="round" />
      <Path d="M50 56 L50 28 A28 28 0 0 1 77 63 Z" fill="#F9423A" />
      <Path d="M50 56 L77 63" stroke="#1C1A24" strokeWidth="7" strokeLinecap="round" />
      <Circle cx="50" cy="56" r="6" fill="#1C1A24" />
    </Svg>
  ),
  Game: QuickDrawGame,
};

const styles = StyleSheet.create({
  big: { fontFamily: DISPLAY, fontSize: 58 },
  small: { fontFamily: BODY, fontSize: 17 },
  pips: { flexDirection: 'row', gap: 12, marginTop: 18 },
  pip: { width: 20, height: 20, borderRadius: 10, borderWidth: 4 },
});
