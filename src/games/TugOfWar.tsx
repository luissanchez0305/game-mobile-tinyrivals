import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Player } from '../logic/types';
import { Countdown } from '../ui/Countdown';
import { buzzWin, tapLight } from '../ui/haptics';
import { BODY, DISPLAY, PLAYERS } from '../ui/theme';
import { Halves } from './Halves';
import type { GameDef, GameProps } from './types';

const LEAD_TO_WIN = 20;

function TugGame({ height, onFinish }: GameProps) {
  const [go, setGo] = useState(false);
  const lead = useRef(0);
  const over = useRef(false);
  const rope = useSharedValue(0);
  const bump = [useSharedValue(1), useSharedValue(1)];
  const reach = height / 2 - 40;

  const pull = (p: Player) => {
    if (!go || over.current) return;
    tapLight();
    lead.current += p === 0 ? 1 : -1;
    rope.set(withSpring((lead.current / LEAD_TO_WIN) * reach, { damping: 14, stiffness: 260, mass: 1 }));
    bump[p].set(withSequence(withTiming(0.9, { duration: 40 }), withTiming(1, { duration: 90 })));
    if (Math.abs(lead.current) >= LEAD_TO_WIN) {
      over.current = true;
      buzzWin();
      onFinish(p);
    }
  };
  const knot = useAnimatedStyle(() => ({ transform: [{ translateY: rope.get() }] }));
  const b0 = useAnimatedStyle(() => ({ transform: [{ scale: bump[0].get() }] }));
  const b1 = useAnimatedStyle(() => ({ transform: [{ scale: bump[1].get() }] }));
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Halves onTap={pull} label="pull" color={(p) => PLAYERS[p].color}>
        {(p) => (
          <Animated.View style={[styles.pad, { backgroundColor: PLAYERS[p].dark, opacity: go ? 1 : 0, [p === 0 ? 'marginLeft' : 'marginRight']: 60 }, p === 0 ? b0 : b1]}>
            <Text style={styles.tap}>Tap!</Text>
            <Text style={styles.hint}>as fast as you can</Text>
          </Animated.View>
        )}
      </Halves>
      <View style={[StyleSheet.absoluteFill, styles.none]}>
        <View style={styles.mid} />
        <View style={styles.ropeWrap}>
          <Animated.View style={[styles.rope, { height: height * 2 }, knot]}>
            {Array.from({ length: 60 }, (_, i) => <View key={i} style={styles.twist} />)}
            <View style={styles.knot} />
          </Animated.View>
        </View>
      </View>
      <Countdown onDone={() => setGo(true)} />
    </View>
  );
}

export const tugOfWar: GameDef = {
  id: 'tug',
  title: 'Tug of War',
  tagline: 'Fastest thumbs win',
  rules: ['Sit facing each other and wait for Go.', 'Tap your half as fast as you can. Every tap pulls the rope your way.', `Get ${LEAD_TO_WIN} taps ahead to win.`],
  color: '#FF8A3D',
  edge: '#B84E0C',
  stage: '#1C1A24',
  onStage: '#FFFFFF',
  Art: ({ size }) => (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M4 62 Q28 40 50 50 T96 38" stroke="#7A4A17" strokeWidth="13" fill="none" strokeLinecap="round" />
      <Path d="M4 62 Q28 40 50 50 T96 38" stroke="#F0D09A" strokeWidth="8" fill="none" strokeDasharray="7 4" />
      <Path d="M50 54 L38 88 L50 80 L62 88 Z" fill="#F9423A" />
      <Circle cx="50" cy="50" r="11" fill="#F9423A" stroke="#1C1A24" strokeWidth="4" />
    </Svg>
  ),
  Game: TugGame,
};

const styles = StyleSheet.create({
  none: { pointerEvents: 'none' },
  pad: { width: 210, height: 130, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  tap: { fontFamily: DISPLAY, fontSize: 48, color: '#fff' },
  hint: { fontFamily: BODY, fontSize: 15, color: '#fff' },
  mid: { position: 'absolute', left: 0, right: 0, top: '50%', height: 6, marginTop: -3, backgroundColor: '#1C1A24' },
  ropeWrap: { ...StyleSheet.absoluteFill, left: 34, right: undefined, width: 26, alignItems: 'center', justifyContent: 'center' },
  rope: { width: 20, backgroundColor: '#E2B870', borderRadius: 10, alignItems: 'center', justifyContent: 'space-around' },
  twist: { width: 20, height: 4, backgroundColor: '#A87632', transform: [{ rotate: '-24deg' }] },
  knot: { position: 'absolute', top: '50%', marginTop: -26, width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFC933', borderWidth: 6, borderColor: '#1C1A24' },
});
