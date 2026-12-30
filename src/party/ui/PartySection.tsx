import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { Tile } from '../../ui/Tile';
import { ToyButton } from '../../ui/ToyButton';
import { PARTY_GAMES } from '../games/registry';
import { loadSeat } from '../net/session';

/** `room` goes back to a room this phone still has a seat in. */
export type PartyDoor = { to: 'host'; game?: string } | { to: 'join' } | { to: 'room'; code: string };

/** Measures shared by both halves of the menu. */
export interface SectionSize { page: number; cols: number; tile: number; gap: number }

function PhonesArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x="34" y="8" width="32" height="56" rx="7" fill="#fff" />
      <Path d="M41 20 h8 v8 h-8 Z M53 20 h6 v6 h-6 Z M41 32 h6 v6 h-6 Z M51 31 h8 v8 h-8 Z M43 43 h14 v5 h-14 Z" fill="#1C1A24" />
      <Rect x="4" y="42" width="26" height="46" rx="6" fill="#1E9BF0" />
      <Rect x="37" y="70" width="26" height="24" rx="6" fill="#37D67A" />
      <Rect x="70" y="42" width="26" height="46" rx="6" fill="#F9423A" />
    </Svg>
  );
}

/** The group half of the menu: everyone on their own phone. */
export function PartySection({ page, cols, tile, gap, onDoor }: SectionSize & { onDoor: (door: PartyDoor) => void }) {
  const [room, setRoom] = useState<string | null>(null);
  // Looks again on every visit, because the menu stays mounted behind a room.
  useFocusEffect(useCallback(() => {
    let on = true;
    void loadSeat().then((s) => on && setRoom(s?.code ?? null));
    return () => {
      on = false;
    };
  }, []));
  return (
    <>
      <View style={[styles.hero, { marginBottom: gap + 6 }]}>
        <View style={styles.pitch}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.title}>Play as a group</Text>
            <Text style={styles.text}>Up to 8 players, each on their own phone. One opens a room, the others scan the code.</Text>
          </View>
          <PhonesArt size={Math.min(page * 0.28, 150)} />
        </View>
        {room ? <ToyButton label={`Back to room ${room}`} onPress={() => onDoor({ to: 'room', code: room })} color="#37D67A" edge="#16874A" /> : null}
        <View style={styles.doors}>
          <ToyButton label="Start a room" onPress={() => onDoor({ to: 'host' })} color="#F9423A" edge="#A81C16" textColor="#fff" style={{ flex: 1 }} />
          <ToyButton label="Scan to join" onPress={() => onDoor({ to: 'join' })} color="#fff" edge="#A9A4BB" style={{ flex: 1 }} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, rowGap: gap + 6 }}>
        {PARTY_GAMES.map((g, i) => <Tile key={g.id} game={g} width={i === PARTY_GAMES.length - 1 && PARTY_GAMES.length % cols === 1 ? page - 32 : tile} onOpen={(game) => onDoor({ to: 'host', game })} />)}
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  hero: { borderRadius: 26, padding: 18, gap: 12, backgroundColor: INK },
  pitch: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: DISPLAY, fontSize: 30, lineHeight: 33, color: '#fff' },
  text: { fontFamily: BODY, fontSize: 15, lineHeight: 21, color: '#E5DDF2' },
  doors: { flexDirection: 'row', gap: 12 },
});
