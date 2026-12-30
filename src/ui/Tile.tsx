import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GameDef } from '../games/types';
import { BODY, DISPLAY, INK } from './theme';

export type TileGame = Pick<GameDef, 'id' | 'title' | 'tagline' | 'color' | 'edge' | 'Art'>;

/** A game in a menu. */
export function Tile<T extends TileGame>({ game, width, onOpen }: { game: T; width: number; onOpen: (id: T['id']) => void }) {
  return (
    <Pressable onPress={() => onOpen(game.id)} accessibilityRole="button" accessibilityLabel={`${game.title}. ${game.tagline}`} style={{ width }}>
      {({ pressed }) => (
        <View style={[styles.edge, { backgroundColor: game.edge }]}>
          <View style={[styles.tile, { backgroundColor: game.color, transform: [{ translateY: pressed ? 0 : -7 }] }]}>
            <View style={styles.art}><game.Art size={Math.min(width * 0.56, 120)} /></View>
            <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{game.title}</Text>
            <Text style={styles.tag} numberOfLines={1} adjustsFontSizeToFit>{game.tagline}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: { borderRadius: 26 },
  tile: { borderRadius: 26, padding: 14, alignItems: 'center' },
  art: { height: 128, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: DISPLAY, fontSize: 21, color: INK, marginTop: 8 },
  tag: { fontFamily: BODY, fontSize: 14, color: INK },
});
