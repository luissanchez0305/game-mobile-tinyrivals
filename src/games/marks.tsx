import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Player } from '../logic/types';
import { PLAYERS } from '../ui/theme';

/** Springs its children into view once. */
export function Pop({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const s = useSharedValue(0);
  useEffect(() => {
    s.set(withDelay(delay, withSpring(1, { damping: 10, stiffness: 180, mass: 1 })));
  }, [s, delay]);
  const anim = useAnimatedStyle(() => ({ opacity: Math.min(1, s.get() * 2), transform: [{ scale: s.get() }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

export function Mark({ player, size }: { player: Player; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {player === 0 ? (
        <Path d="M22 22 L78 78 M78 22 L22 78" stroke={PLAYERS[0].color} strokeWidth="19" strokeLinecap="round" />
      ) : (
        <Circle cx="50" cy="50" r="30" stroke={PLAYERS[1].color} strokeWidth="19" fill="none" />
      )}
    </Svg>
  );
}
