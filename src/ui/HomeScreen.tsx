import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GAMES } from '../games/registry';
import { AdBanner, useMonetization } from '../monetization';
import { PartySection, type PartyDoor, type SectionSize } from '../party/ui/PartySection';
import { RemoveAdsSheet } from './RemoveAdsSheet';
import { Tabs } from './Tabs';
import { BODY, DISPLAY, INK, SUN } from './theme';
import { Tile } from './Tile';

const [FEATURED, ...REST] = GAMES;

function TwoPlayerSection({ page, cols, tile, gap, onOpen }: SectionSize & { onOpen: (id: string) => void }) {
  const hero = Math.min(page * 0.4, 230);
  return (
    <>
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
    </>
  );
}

export function HomeScreen({ onOpen, onDoor }: { onOpen: (id: string) => void; onDoor: (door: PartyDoor) => void }) {
  const inset = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [sheet, setSheet] = useState(false);
  const [section, setSection] = useState<'two' | 'group'>('two');
  const { ready, adFree } = useMonetization();
  const page = Math.min(window.width, 760);
  const cols = page > 600 ? 3 : 2;
  const gap = 14;
  const tile = (page - 32 - gap * (cols - 1)) / cols;
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 14, paddingBottom: 28, paddingHorizontal: 16, width: page, alignSelf: 'center' }}>
        <View style={styles.head}>
          <Text style={styles.name} accessibilityRole="header">Tiny Rivals</Text>
          <Pressable onPress={() => setSheet(true)} accessibilityRole="button" style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}>
            <Text style={styles.pillText}>{ready && adFree ? 'No ads' : 'Remove ads'}</Text>
          </Pressable>
        </View>
        <Text style={styles.sub}>{section === 'two' ? 'Quick games for two players on one phone.' : 'Group games, everyone on their own phone.'}</Text>
        <View style={styles.sections}><Tabs items={[{ key: 'two', label: 'Two players' }, { key: 'group', label: 'Group' }]} value={section} onChange={setSection} /></View>

        {section === 'group'
          ? <PartySection page={page} cols={cols} tile={tile} gap={gap} onDoor={onDoor} />
          : <TwoPlayerSection page={page} cols={cols} tile={tile} gap={gap} onOpen={onOpen} />}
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
  sub: { fontFamily: BODY, fontSize: 16, color: INK, marginBottom: 12 },
  sections: { marginBottom: 24 },
  pill: { minHeight: 44, justifyContent: 'center', borderRadius: 22, paddingHorizontal: 16, backgroundColor: INK },
  pillText: { fontFamily: BODY, fontSize: 15, color: '#fff' },
  edge: { borderRadius: 26 },
  hero: { borderRadius: 26, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroTitle: { fontFamily: DISPLAY, fontSize: 32, lineHeight: 34, color: '#fff' },
  heroTag: { fontFamily: BODY, fontSize: 15, color: '#E5DDF2' },
  play: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#F9423A', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 9 },
  playText: { fontFamily: DISPLAY, fontSize: 20, color: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
});
