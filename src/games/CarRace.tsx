import { memo, useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { LANES, TRACK_LENGTH, makeCourse, startRace, stepRace, type Item, type Race } from '../logic/race';
import type { Player, Winner } from '../logic/types';
import { Countdown } from '../ui/Countdown';
import { buzzBad, buzzWin, tapHeavy, tapLight } from '../ui/haptics';
import { PLAYERS } from '../ui/theme';
import { TapZone } from '../ui/TapZone';
import type { GameDef, GameProps } from './types';

const ROAD = '#3A3D45';
const GRASS = '#4FB04A';

export const CarBody = memo(function CarBody({ player, w }: { player: Player; w: number }) {
  const c = PLAYERS[player];
  return (
    <Svg width={w} height={w * 1.7} viewBox="0 0 60 102">
      <Rect x="1" y="14" width="10" height="22" rx="4" fill="#15161A" />
      <Rect x="49" y="14" width="10" height="22" rx="4" fill="#15161A" />
      <Rect x="1" y="66" width="10" height="24" rx="4" fill="#15161A" />
      <Rect x="49" y="66" width="10" height="24" rx="4" fill="#15161A" />
      <Path d="M18 4 Q30 -2 42 4 Q52 10 52 34 L54 80 Q54 96 44 98 L16 98 Q6 96 6 80 L8 34 Q8 10 18 4 Z" fill={c.color} />
      <Path d="M25 2 L35 2 L36 98 L24 98 Z" fill="#fff" opacity="0.9" />
      <Path d="M14 38 Q30 28 46 38 L43 50 Q30 45 17 50 Z" fill="#17212E" />
      <Path d="M17 74 Q30 79 43 74 L45 84 Q30 89 15 84 Z" fill="#17212E" />
      <Rect x="4" y="90" width="52" height="8" rx="3" fill={c.dark} />
      <Circle cx="15" cy="12" r="4" fill="#FFF3B0" />
      <Circle cx="45" cy="12" r="4" fill="#FFF3B0" />
    </Svg>
  );
});

function ItemArt({ kind, size }: { kind: Item['kind']; size: number }) {
  return kind === 'cone' ? (
    <Svg width={size} height={size} viewBox="0 0 50 50">
      <Rect x="4" y="40" width="42" height="8" rx="3" fill="#C94A12" />
      <Path d="M20 4 Q25 0 30 4 L41 41 L9 41 Z" fill="#FF7A1F" />
      <Path d="M17 15 L33 15 L36 25 L14 25 Z" fill="#fff" />
    </Svg>
  ) : (
    <Svg width={size} height={size} viewBox="0 0 50 50">
      <Circle cx="25" cy="25" r="23" fill="#FFE14D" />
      <Path d="M28 6 L12 28 L23 28 L20 44 L38 20 L27 20 Z" fill="#1C1A24" />
    </Svg>
  );
}

/** One driver's view. The road moves as a single layer, so the whole course costs one animation. */
const Side = memo(function Side({ player, race, course, width, height, onSteer }: {
  player: Player; race: SharedValue<Race>; course: Item[]; width: number; height: number; onSteer: (p: Player, d: -1 | 1) => void;
}) {
  const unit = height / 6;
  const road = Math.min(width * 0.78, height * 1.15);
  const lane = road / LANES;
  const left = (width - road) / 2;
  const carW = Math.min(lane * 0.56, unit * 0.62);
  const carY = height * 0.66;
  const item = Math.min(lane * 0.62, unit * 0.8);
  const car = useDerivedValue(() => race.get().cars[player]);

  const world = useAnimatedStyle(() => ({ transform: [{ translateY: car.get().distance * unit }] }));
  const dashes = useAnimatedStyle(() => ({ transform: [{ translateY: (car.get().distance * unit) % unit }] }));
  const carStyle = useAnimatedStyle(() => {
    const c = car.get();
    const wobble = c.crash > 0 ? Math.sin(c.crash * 45) * 26 : 0;
    return { transform: [{ translateX: left + (c.x + 0.5) * lane - carW / 2 }, { rotate: `${wobble}deg` }, { scale: c.nitro > 0 ? 1.08 : 1 }] };
  });
  const flame = useAnimatedStyle(() => {
    const c = car.get();
    return { opacity: c.nitro > 0 ? 1 : 0, transform: [{ scaleY: 0.8 + 0.5 * Math.abs(Math.sin(c.distance * 5)) }] };
  });
  const streaks = useAnimatedStyle(() => ({ opacity: car.get().nitro > 0 ? 0.6 : 0, transform: [{ translateY: (car.get().distance * unit * 2) % (unit * 2) }] }));

  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: GRASS, transform: [{ rotate: player === 1 ? '180deg' : '0deg' }] }}>
      <View style={[styles.abs, { left, width: road, top: 0, bottom: 0, backgroundColor: ROAD }]} />
      <Animated.View style={[styles.abs, { left: 0, right: 0, top: -unit, height: height + unit * 2 }, dashes]}>
        {Array.from({ length: 9 }, (_, i) => (
          <View key={i} style={[styles.abs, { top: i * unit, left, width: road, height: unit }]}>
            {[1, 2].map((k) => <View key={k} style={[styles.abs, { left: k * lane - 3, width: 6, height: unit * 0.5, borderRadius: 3, backgroundColor: '#fff', opacity: 0.75 }]} />)}
            {[0, 1].map((s) => (
              <View key={s} style={[styles.abs, { [s ? 'right' : 'left']: -8, width: 10, height: unit, backgroundColor: '#fff' }]}>
                <View style={{ height: unit / 2, backgroundColor: '#E5352B' }} />
              </View>
            ))}
          </View>
        ))}
      </Animated.View>
      <Animated.View style={[styles.abs, { left, width: road, top: carY + (carW * 1.7) / 2 }, world]}>
        {course.map((o, i) => (
          <View key={i} style={[styles.abs, { left: (o.lane + 0.5) * lane - item / 2, top: -o.at * unit - item / 2 }]}><ItemArt kind={o.kind} size={item} /></View>
        ))}
        <View style={[styles.abs, styles.finish, { width: road, height: unit * 0.6, top: -TRACK_LENGTH * unit - unit * 0.6 }]}>
          {Array.from({ length: 24 }, (_, i) => <View key={i} style={{ width: road / 12, height: unit * 0.3, backgroundColor: (i + Math.floor(i / 12)) % 2 ? '#111' : '#fff' }} />)}
        </View>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, streaks]}>
        {[0.1, 0.24, 0.41, 0.6, 0.77, 0.9].map((x, i) => <View key={x} style={[styles.abs, { left: width * x, top: (i % 3) * unit * 1.6 - unit * 2, width: 3, height: unit * 1.8, borderRadius: 2, backgroundColor: '#fff' }]} />)}
      </Animated.View>
      <Animated.View style={[styles.abs, { top: carY, width: carW }, carStyle]}>
        <Animated.View style={[styles.abs, { top: carW * 1.62, left: carW * 0.28, transformOrigin: 'top' }, flame]}>
          <Svg width={carW * 0.44} height={carW * 0.9} viewBox="0 0 20 40"><Path d="M0 0 L20 0 Q18 22 10 40 Q2 22 0 0 Z" fill="#FF8A1F" /><Path d="M5 0 L15 0 Q14 14 10 24 Q6 14 5 0 Z" fill="#FFF3B0" /></Svg>
        </Animated.View>
        <CarBody player={player} w={carW} />
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
        {([-1, 1] as const).map((d) => (
          <TapZone key={d} label={`${PLAYERS[player].name}: steer ${d < 0 ? 'left' : 'right'}`} onTap={() => onSteer(player, d)} style={[styles.zone, { alignItems: d < 0 ? 'flex-start' : 'flex-end' }]}>
            <View style={[styles.pad, { backgroundColor: PLAYERS[player].color }]}>
              <Svg width={26} height={26} viewBox="0 0 24 24"><Path d={d < 0 ? 'M15 4 L7 12 L15 20' : 'M9 4 L17 12 L9 20'} stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </View>
          </TapZone>
        ))}
      </View>
    </View>
  );
});

function Progress({ race, width }: { race: SharedValue<Race>; width: number }) {
  const w = width - 40;
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(1, race.get().cars[0].distance / TRACK_LENGTH) * w }] }));
  const b = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(1, race.get().cars[1].distance / TRACK_LENGTH) * w }] }));
  return (
    <View style={styles.progress}>
      <View style={{ width: w, height: 4, borderRadius: 2, backgroundColor: '#6B6F7A' }} />
      <Animated.View style={[styles.dot, { top: 2, backgroundColor: PLAYERS[1].color }, b]} />
      <Animated.View style={[styles.dot, { top: 12, backgroundColor: PLAYERS[0].color }, a]} />
    </View>
  );
}

function CarRaceGame({ width, height, onFinish }: GameProps) {
  const [course] = useState<Item[]>(() => makeCourse());
  const half = (height - 26) / 2;
  const race = useSharedValue<Race>(startRace());
  const lanes = useSharedValue<number[]>([1, 1]);
  const running = useSharedValue(false);
  const wanted = useRef<[number, number]>([1, 1]);

  const finish = useCallback((w: Winner) => {
    buzzWin();
    onFinish(w);
  }, [onFinish]);
  const steer = useCallback((p: Player, d: -1 | 1) => {
    tapLight();
    wanted.current[p] = Math.max(0, Math.min(LANES - 1, wanted.current[p] + d));
    lanes.set([...wanted.current]);
  }, [lanes]);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (!running.get()) return;
    race.set(stepRace(race.get(), course, lanes.get(), Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000)));
  });
  useAnimatedReaction(() => race.get().winner, (now, before) => {
    if (now !== null && before === null) scheduleOnRN(finish, now);
  });
  useAnimatedReaction(() => [race.get().cars[0].crash > 0, race.get().cars[1].crash > 0], (now, before) => {
    if (before && ((now[0] && !before[0]) || (now[1] && !before[1]))) scheduleOnRN(buzzBad);
  });
  useAnimatedReaction(() => race.get().cars[0].nitro > 0 || race.get().cars[1].nitro > 0, (now, before) => {
    if (now && !before) scheduleOnRN(tapHeavy);
  });

  return (
    <View style={{ width, height }}>
      <Side player={1} race={race} course={course} width={width} height={half} onSteer={steer} />
      <Progress race={race} width={width} />
      <Side player={0} race={race} course={course} width={width} height={half} onSteer={steer} />
      <Countdown onDone={() => running.set(true)} />
    </View>
  );
}

export const carRace: GameDef = {
  id: 'race',
  title: 'Car Race',
  tagline: 'Dodge and boost',
  rules: [
    'Sit facing each other. Each player drives in their own half of the screen.',
    'Tap the left or right side of your half to change lane.',
    'Cones slow you down. Lightning bolts give a burst of speed.',
    'Both roads are identical. First over the finish line wins.',
  ],
  color: '#5CC255',
  edge: '#2F7D2B',
  stage: '#2A2C33',
  onStage: '#FFFFFF',
  Art: ({ size }) => (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: size * 0.08 }}>
      <View style={{ marginTop: size * 0.2 }}><CarBody player={1} w={size * 0.38} /></View>
      <View style={{ marginBottom: size * 0.2 }}><CarBody player={0} w={size * 0.38} /></View>
    </View>
  ),
  Game: CarRaceGame,
};

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  zone: { flex: 1, justifyContent: 'flex-end', padding: 12 },
  pad: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', opacity: 0.9 },
  finish: { flexDirection: 'row', flexWrap: 'wrap' },
  progress: { height: 26, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: '#1D1F25' },
  dot: { position: 'absolute', left: 14, width: 12, height: 12, borderRadius: 6 },
});
