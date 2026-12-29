import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { GameDef } from '../games/types';
import type { Player, Winner } from '../logic/types';
import { useMonetization } from '../monetization';
import { Confetti } from './Confetti';
import { Sheet } from './Sheet';
import { BODY, DISPLAY, INK, PLAYERS } from './theme';
import { ToyButton } from './ToyButton';

function Score({ player, wins, turn }: { player: Player; wins: number; turn: Player | null }) {
  const active = turn === player;
  // When both play at once, neither side is faded.
  const faded = turn !== null && !active;
  const on = useSharedValue(0);
  const dim = useSharedValue(0);
  useEffect(() => {
    on.set(withSpring(active ? 1 : 0, { damping: 13, stiffness: 200, mass: 1 }));
    dim.set(withTiming(faded ? 1 : 0, { duration: 200 }));
  }, [on, dim, active, faded]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + on.get() * 0.14 }], opacity: 1 - dim.get() * 0.35 }));
  const c = PLAYERS[player];
  return (
    <Animated.View accessibilityLabel={`${c.name}, ${wins} wins${active ? ', to move' : ''}`} style={[styles.score, { backgroundColor: c.color, borderColor: active ? '#fff' : 'transparent' }, style]}>
      <Text style={styles.scoreText}>{c.name}</Text>
      <Text style={styles.scoreNum}>{wins}</Text>
    </Animated.View>
  );
}

export function GameScreen({ game, onExit }: { game: GameDef; onExit: () => void }) {
  const inset = useSafeAreaInsets();
  const { roundFinished, showAdIfDue } = useMonetization();
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [round, setRound] = useState(0);
  const [turn, setTurn] = useState<Player | null>(null);
  const [wins, setWins] = useState<[number, number]>([0, 0]);
  const [winner, setWinner] = useState<Winner | null>(null);
  const [card, setCard] = useState(false);
  const [help, setHelp] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** True from asking for an ad until it is closed, so a second tap cannot start two rounds. */
  const waiting = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const delay = game.resultDelay ?? 1100;
  const finish = useCallback((w: Winner) => {
    setWinner(w);
    if (w !== 'draw') setWins((s) => (w === 0 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
    roundFinished();
    timer.current = setTimeout(() => setCard(true), w === 'draw' ? 700 : delay);
  }, [roundFinished, delay]);

  /** Ads come between rounds. The next step waits until the ad is closed, so no countdown runs behind it. */
  const afterAd = (next: () => void) => {
    if (waiting.current) return;
    waiting.current = true;
    showAdIfDue(() => {
      waiting.current = false;
      // The phone's own back button may have closed this screen meanwhile.
      if (mounted.current) next();
    });
  };
  const again = () =>
    afterAd(() => {
      setCard(false);
      setWinner(null);
      setRound((r) => r + 1);
    });
  const leave = () => (winner === null ? onExit() : afterAd(onExit));

  const color = winner === null || winner === 'draw' ? null : PLAYERS[winner];
  return (
    <View style={[styles.root, { backgroundColor: game.stage, paddingTop: inset.top, paddingBottom: inset.bottom }]}>
      <View style={styles.bar}>
        <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Back to all games" style={styles.icon}>
          <Svg width={28} height={28} viewBox="0 0 24 24"><Path d="M15 4 L7 12 L15 20" stroke={game.onStage} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
        </Pressable>
        <View style={styles.scores}>
          <Score player={0} wins={wins[0]} turn={turn} />
          <Score player={1} wins={wins[1]} turn={turn} />
        </View>
        <Pressable onPress={() => setHelp(true)} accessibilityRole="button" accessibilityLabel="How to play" style={styles.icon}>
          <Text style={{ fontFamily: DISPLAY, fontSize: 28, color: game.onStage }}>?</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {area ? <game.Game key={round} width={area.width} height={area.height} starter={(round % 2) as Player} onTurn={setTurn} onFinish={finish} /> : null}
      </View>
      {area && color ? <Confetti key={round} width={area.width} height={area.height} /> : null}
      {card ? (
        <View style={styles.cardWrap}>
          <Animated.View entering={ZoomIn.springify().damping(13).stiffness(180).mass(1)} style={styles.card}>
            <Text style={[styles.result, { color: color ? color.dark : INK }]} accessibilityLiveRegion="assertive">{color ? `${color.name} wins!` : "It's a draw!"}</Text>
            <View style={styles.buttons}>
              <ToyButton label="All games" onPress={leave} color="#E9E6F0" edge="#B9B3C8" style={{ flex: 1 }} />
              <ToyButton label="Play again" onPress={again} color={color ? color.color : '#FFC933'} edge={color ? color.dark : '#B88700'} textColor={color ? '#fff' : INK} style={{ flex: 1 }} />
            </View>
          </Animated.View>
        </View>
      ) : null}
      {help ? (
        <Sheet title={`How to play ${game.title}`} onClose={() => setHelp(false)}>
          {game.rules.map((r) => <Text key={r} style={styles.rule}>{r}</Text>)}
          <ToyButton label="Got it" onPress={() => setHelp(false)} color="#FFC933" edge="#B88700" />
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 62, zIndex: 2 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  scores: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 12 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 40, borderRadius: 20, borderWidth: 3 },
  scoreText: { fontFamily: BODY, fontSize: 16, color: '#fff' },
  scoreNum: { fontFamily: DISPLAY, fontSize: 20, color: '#fff' },
  cardWrap: { position: 'absolute', left: 0, right: 0, bottom: 28, alignItems: 'center', paddingHorizontal: 16, pointerEvents: 'box-none' },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 28, padding: 20, gap: 14, boxShadow: '0 10px 40px rgba(0,0,0,.35)' },
  result: { fontFamily: DISPLAY, fontSize: 36, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12 },
  rule: { fontFamily: BODY, fontSize: 17, lineHeight: 24, color: INK },
});
