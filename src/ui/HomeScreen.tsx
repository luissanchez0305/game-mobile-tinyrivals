import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GAMES } from '../games/registry';
import type { GameDef } from '../games/types';
import { AdBanner, useMonetization } from '../monetization';
import { RemoveAdsSheet } from './RemoveAdsSheet';
import { BODY, DISPLAY, INK, SUN } from './theme';

const [FEATURED, ...REST] = GAMES;

function Tile({ game, width, onOpen }: { game: GameDef; width: number; onOpen: (id: string) => void }) {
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

export function HomeScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const inset = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [sheet, setSheet] = useState(false);
  const { ready, adFree } = useMonetization();
  const page = Math.min(window.width, 760);
  const cols = page > 600 ? 3 : 2;
  const gap = 14;
  const tile = (page - 32 - gap * (cols - 1)) / cols;
  const hero = Math.min(page * 0.4, 230);
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 14, paddingBottom: 28, paddingHorizontal: 16, width: page, alignSelf: 'center' }}>
        <View style={styles.head}>
          <Text style={styles.name} accessibilityRole="header">Tiny Rivals</Text>
          <Pressable onPress={() => setSheet(true)} accessibilityRole="button" style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}>
            <Text style={styles.pillText}>{ready && adFree ? 'No ads' : 'Remove ads'}</Text>
          </Pressable>
        </View>
        <Text style={styles.sub}>Quick games for two players on one phone.</Text>

        <Pressable onPress={() => onOpen(FEATURED.id)} accessibilityRole="button" accessibilityLabel={`${FEATURED.title}. ${FEATURED.tagline}`}>
          {({ pressed }) => (
            <View style={[styles.edge, { backgroundColor: FEATURED.edge, marginBottom: gap + 6 }]}>
              <View style={[styles.hero, { backgroundColor: FEATURED.color, transform: [{ translateY: pressed ? 0 : -7 }] }]}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.heroTitle}>{FEATURED.title}</Text>
                  <Text style={styles.heroTag}>{FEATURED.tagline}</Text>
                  <View style={styles.play}><Text style={styles.playText}>Play</Text></View>
                </View>
                <FEATURED.Art size={hero} />
              </View>
            </View>
          )}
        </Pressable>
        <View style={[styles.grid, { gap, rowGap: gap + 6 }]}>
          {REST.map((g, i) => <Tile key={g.id} game={g} width={i === REST.length - 1 && REST.length % cols === 1 ? page - 32 : tile} onOpen={onOpen} />)}
        </View>
      </ScrollView>
      <View style={{ paddingBottom: inset.bottom, backgroundColor: SUN }}><AdBanner /></View>
      {sheet ? <RemoveAdsSheet onClose={() => setSheet(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUN },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontFamily: DISPLAY, fontSize: 38, color: INK },
  sub: { fontFamily: BODY, fontSize: 16, color: INK, marginBottom: 22 },
  pill: { minHeight: 44, justifyContent: 'center', borderRadius: 22, paddingHorizontal: 16, backgroundColor: INK },
  pillText: { fontFamily: BODY, fontSize: 15, color: '#fff' },
  edge: { borderRadius: 26 },
  hero: { borderRadius: 26, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroTitle: { fontFamily: DISPLAY, fontSize: 32, lineHeight: 34, color: '#fff' },
  heroTag: { fontFamily: BODY, fontSize: 15, color: '#E5DDF2' },
  play: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#F9423A', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 9 },
  playText: { fontFamily: DISPLAY, fontSize: 20, color: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { borderRadius: 26, padding: 14, alignItems: 'center' },
  art: { height: 128, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: DISPLAY, fontSize: 21, color: INK, marginTop: 8 },
  tag: { fontFamily: BODY, fontSize: 14, color: INK },
});
