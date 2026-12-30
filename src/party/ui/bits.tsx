import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import type { PlayerId } from '../logic/types';

/** One per seat, all dark enough for white letters. */
export const PARTY_COLORS = ['#E3342B', '#1473CF', '#1B8544', '#8440D6', '#C85A05', '#CF2B7C', '#0B7F86', '#74472A'] as const;

export interface Person { name: string; color: string }
export type Who = (id: PlayerId) => Person;

/** "Ana", "Ana and Ben", "Ana, Ben and Cat". */
export const nameList = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function Avatar({ person, size = 36, faded }: { person: Person; size?: number; faded?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: person.color, alignItems: 'center', justifyContent: 'center', opacity: faded ? 0.4 : 1 }}>
      <Text style={{ fontFamily: DISPLAY, fontSize: size * 0.5, color: '#fff' }}>{person.name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export function Crown({ size = 18, color = '#B88700' }: { size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M3 7 L8 11 L12 4 L16 11 L21 7 L19 19 L5 19 Z" fill={color} strokeLinejoin="round" stroke={color} strokeWidth="2" /></Svg>;
}

/** Re-renders with the server's time, for countdowns. */
export function useNow(now: () => number, every = 250): number {
  const [t, setT] = useState(now);
  useEffect(() => {
    const id = setInterval(() => setT(now()), every);
    return () => clearInterval(id);
  }, [now, every]);
  return t;
}

/** Time left, as a shrinking bar and in seconds. */
export function Clock({ ends, total, now, color }: { ends: number; total: number; now: () => number; color: string }) {
  const t = useNow(now);
  const left = Math.max(0, Math.min(total, ends - t));
  const seconds = Math.ceil(left / 1000);
  return (
    <View style={styles.clock} accessibilityLabel={`${seconds} seconds left`}>
      <View style={[styles.track, { backgroundColor: `${color}33` }]}><View style={[styles.fill, { backgroundColor: color, width: `${(left / total) * 100}%` }]} /></View>
      <Text style={[styles.seconds, { color }]}>{seconds}</Text>
    </View>
  );
}

/** Scrolls when a small phone or a big group needs it, and keeps buttons working while the keyboard is up. */
export function Page({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, style]}>{children}</ScrollView>;
}
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}
export function Big({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.big, style]}>{children}</Text>;
}
export function Say({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.say, style]}>{children}</Text>;
}

/** Points so far, best first. `gains` shows what the last round added. */
export function Standings({ scores, gains, who }: { scores: Record<PlayerId, number>; gains?: Record<PlayerId, number>; who: Who }) {
  const rows = Object.keys(scores).map(Number).sort((a, b) => scores[b] - scores[a]);
  return (
    <Panel style={{ gap: 8 }}>
      {rows.map((p) => (
        <View key={p} style={styles.row}>
          <Avatar person={who(p)} size={30} />
          <Text style={styles.name} numberOfLines={1}>{who(p).name}</Text>
          {gains?.[p] ? <Text style={styles.gain}>+{gains[p]}</Text> : null}
          <Text style={styles.points}>{scores[p]}</Text>
        </View>
      ))}
    </Panel>
  );
}

/** The end of a game that is played for points. */
export function FinalScore({ scores, who }: { scores: Record<PlayerId, number>; who: Who }) {
  return (
    <Page>
      <Panel><Big>Final score</Big></Panel>
      <Standings scores={scores} who={who} />
    </Page>
  );
}

const styles = StyleSheet.create({
  clock: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 26 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  seconds: { fontFamily: DISPLAY, fontSize: 20, minWidth: 28, textAlign: 'right' },
  page: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', padding: 16, paddingTop: 10, gap: 14 },
  panel: { backgroundColor: '#fff', borderRadius: 22, padding: 14 },
  big: { fontFamily: DISPLAY, fontSize: 26, textAlign: 'center', color: INK },
  say: { fontFamily: BODY, fontSize: 17, lineHeight: 24, textAlign: 'center', color: INK },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, fontFamily: BODY, fontSize: 17, color: INK },
  gain: { fontFamily: DISPLAY, fontSize: 17, color: '#16874A' },
  points: { fontFamily: DISPLAY, fontSize: 21, color: INK, minWidth: 44, textAlign: 'right' },
});
