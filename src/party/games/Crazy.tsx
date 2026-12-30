import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { tapLight } from '../../ui/haptics';
import { ToyButton } from '../../ui/ToyButton';
import { CRAZY_TURN_MS, RANKS, SUITS, canPlay, isWild, rankOf, suitOf, type Card, type CrazyLog, type CrazyMove, type CrazyView } from '../logic/crazy';
import { Avatar, Big, Page, Panel, Say, type Who } from '../ui/bits';
import type { PartyGameDef, PartyGameProps } from './types';

type Props = PartyGameProps<CrazyView, CrazyMove>;

/** Four colors instead of two, so suits can be told apart at a glance. */
const LOOK = [
  { color: '#1C1A24', d: 'M50 6 C58 26 92 42 92 64 C92 82 70 88 57 75 L65 95 L35 95 L43 75 C30 88 8 82 8 64 C8 42 42 26 50 6 Z' },
  { color: '#E3342B', d: 'M50 90 C8 60 4 38 11 25 C20 9 42 11 50 30 C58 11 80 9 89 25 C96 38 92 60 50 90 Z' },
  { color: '#1B8544', d: 'M46 60 A20 20 0 1 1 32 32 A20 20 0 1 1 68 32 A20 20 0 1 1 54 60 L62 94 L38 94 Z' },
  { color: '#1473CF', d: 'M50 4 L86 50 L50 96 L14 50 Z' },
] as const;
/** What a card does, printed on it. */
const EFFECT: Record<number, string> = { 0: 'turn', 1: '+2', 7: 'wild', 11: 'skip' };

export function Suit({ suit, size }: { suit: number; size: number }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100"><Path d={LOOK[suit].d} fill={LOOK[suit].color} strokeLinejoin="round" /></Svg>;
}
/** `bare` leaves out the effect, for pictures of cards. */
export function PlayCard({ card, width, bare }: { card: Card; width: number; bare?: boolean }) {
  const suit = suitOf(card);
  const effect = bare ? undefined : EFFECT[rankOf(card)];
  return (
    <View style={[styles.card, { width, height: width * 1.42, borderRadius: width * 0.14 }]}>
      <Text style={{ position: 'absolute', left: width * 0.1, top: width * 0.04, fontFamily: DISPLAY, fontSize: width * 0.36, color: LOOK[suit].color }}>{RANKS[rankOf(card)]}</Text>
      <View style={{ position: 'absolute', left: width * 0.27, top: width * 0.5 }}><Suit suit={suit} size={width * 0.46} /></View>
      {effect ? <Text style={{ position: 'absolute', bottom: width * 0.05, width: '100%', textAlign: 'center', fontFamily: BODY, fontSize: Math.max(12, width * 0.18), color: INK }}>{effect}</Text> : null}
    </View>
  );
}
function CardBack({ width }: { width: number }) {
  return (
    <View style={[styles.card, { width, height: width * 1.42, borderRadius: width * 0.14, backgroundColor: '#F9423A', borderWidth: width * 0.07, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ fontFamily: DISPLAY, fontSize: width * 0.5, color: '#FFC933' }}>8</Text>
    </View>
  );
}

const cardName = (c: Card) => `${RANKS[rankOf(c)]} of ${SUITS[suitOf(c)]}`;
function tell(l: CrazyLog, who: Who): string {
  const name = who(l.who).name;
  if (l.what === 'draw') return `${name} drew a card.`;
  if (l.what === 'pass') return `${name} passed.`;
  if (l.what === 'late') return `${name} ran out of time.`;
  if (l.what === 'left') return `${name} left the game.`;
  const wish = l.suit === undefined ? '' : ` and wants ${SUITS[l.suit]}`;
  const hit = l.hit === undefined ? '' : ` ${who(l.hit).name} ${rankOf(l.card!) === 1 ? 'draws two and misses a turn.' : 'misses a turn.'}`;
  return `${name} played the ${cardName(l.card!)}${wish}.${hit}`;
}

function Group({ view, who }: Props) {
  return (
    <Page>
      <View style={styles.middle}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <CardBack width={74} />
          <Text style={styles.caption}>{view.deckCount} left</Text>
        </View>
        <View style={{ alignItems: 'center', gap: 6 }}><PlayCard card={view.top} width={112} /></View>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <View style={styles.wanted}><Suit suit={view.suit} size={40} /></View>
          <Text style={styles.caption}>{SUITS[view.suit]}</Text>
        </View>
      </View>
      <View style={styles.seats}>
        {/* Listed in playing order, so the next player is always the next seat. */}
        {(view.dir === 1 ? view.order : [...view.order].reverse()).map((p) => {
          const on = view.winner === null && view.turn === p;
          return (
            <View key={p} style={[styles.seat, on && styles.active]} accessibilityLabel={`${who(p).name}, ${view.counts[p]} cards${on ? ', playing now' : ''}`}>
              <Avatar person={who(p)} size={34} />
              <Text style={styles.name} numberOfLines={1}>{who(p).name}</Text>
              <View style={[styles.count, view.counts[p] === 1 && { backgroundColor: '#F9423A' }]}><Text style={[styles.countText, view.counts[p] === 1 && { color: '#fff' }]}>{view.counts[p]}</Text></View>
            </View>
          );
        })}
      </View>
      <View style={{ gap: 4 }}>
        {[...view.log].reverse().slice(0, 4).map((l, i) => <Text key={view.log.length - i} style={[styles.log, { opacity: 1 - i * 0.2 }]}>{tell(l, who)}</Text>)}
      </View>
    </Page>
  );
}

function Mine({ view, me, who, send, busy }: Props) {
  /** An eight that still needs a suit. */
  const [wild, setWild] = useState<Card | null>(null);
  const my = view.turn === me && view.winner === null;
  const play = (card: Card) => {
    if (!my || busy || !canPlay(card, view.top, view.suit)) return;
    tapLight();
    if (isWild(card) && view.hand.length > 1) setWild(card);
    else void send({ t: 'play', card, suit: suitOf(card) });
  };
  const choosing = my && wild !== null && view.hand.includes(wild);
  return (
    <Page>
      <View style={styles.strip}>
        <PlayCard card={view.top} width={58} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.turn}>{view.winner !== null ? 'Game over' : my ? 'Your turn' : `${who(view.turn).name} is playing`}</Text>
          <Text style={styles.hint}>{view.winner !== null ? `${view.winner === me ? 'You have' : `${who(view.winner).name} has`} no cards left.` : my && view.drawn ? 'Play a card or pass.' : `Match ${SUITS[view.suit]}, ${RANKS[rankOf(view.top)] === '8' ? '' : `a ${RANKS[rankOf(view.top)]} `}or play an 8.`}</Text>
        </View>
        <View style={[styles.wanted, { width: 54, height: 54 }]}><Suit suit={view.suit} size={30} /></View>
      </View>
      {/* Above the hand, so a long hand cannot push it off a small screen. */}
      {my && !choosing ? (
        view.drawn
          ? <ToyButton label="Pass" onPress={() => void send({ t: 'pass' })} disabled={busy} color="#E9E6F0" edge="#B9B3C8" />
          : <ToyButton label="Draw a card" onPress={() => void send({ t: 'draw' })} disabled={busy} color="#FFC933" edge="#B88700" />
      ) : null}
      {choosing ? (
        <Panel style={{ gap: 12 }}>
          <Big>Which suit do you want?</Big>
          <View style={styles.suits}>
            {SUITS.map((name, s) => (
              <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} disabled={busy} onPress={() => { setWild(null); void send({ t: 'play', card: wild, suit: s }); }} style={({ pressed }) => [styles.suit, pressed && { opacity: 0.6 }]}>
                <Suit suit={s} size={44} />
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => setWild(null)} accessibilityRole="button" style={styles.link}><Text style={styles.linkText}>Keep the eight</Text></Pressable>
        </Panel>
      ) : (
        <View style={styles.hand}>
          {view.hand.map((c) => {
            const ok = my && canPlay(c, view.top, view.suit);
            return (
              <Pressable key={c} onPress={() => play(c)} accessibilityRole="button" accessibilityLabel={cardName(c)} accessibilityState={{ disabled: !ok }} style={({ pressed }) => ({ opacity: my && !ok ? 0.45 : 1, transform: [{ translateY: pressed && ok ? 0 : ok ? -8 : 0 }] })}>
                <PlayCard card={c} width={72} />
              </Pressable>
            );
          })}
        </View>
      )}
      {!my && view.hand.length === 1 ? <Say style={{ color: '#fff' }}>One card left!</Say> : null}
    </Page>
  );
}

export const crazyGame: PartyGameDef<CrazyView, CrazyMove> = {
  id: 'crazy',
  title: 'Crazy Eights',
  tagline: 'Empty your hand first',
  rules: [
    'Play a card that matches the suit or the number on the table. If you cannot, draw one.',
    'An 8 always fits, and you pick the next suit.',
    'A 2 makes the next player draw two and miss a turn. A queen skips a player. An ace turns the order around.',
    'The first one without cards wins.',
  ],
  color: '#FF8A7A', edge: '#B8433A', stage: '#14624B', onStage: '#fff',
  mine: 'My cards',
  players: (v) => v.order,
  clock: (v) => (v.winner === null ? { ends: v.deadline, total: CRAZY_TURN_MS } : null),
  Art: ({ size }) => (
    <View style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', left: size * 0.04, top: size * 0.12, transform: [{ rotate: '-14deg' }] }}><PlayCard bare card={13 + 7} width={size * 0.52} /></View>
      <View style={{ position: 'absolute', right: size * 0.04, top: size * 0.12, transform: [{ rotate: '12deg' }] }}><PlayCard bare card={39 + 7} width={size * 0.52} /></View>
    </View>
  ),
  Group, Mine,
};

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', boxShadow: '0 3px 0 rgba(0,0,0,.25)', overflow: 'hidden' },
  middle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22, paddingVertical: 8 },
  caption: { fontFamily: BODY, fontSize: 15, color: '#fff' },
  wanted: { width: 74, height: 74, borderRadius: 40, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  seats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  seat: { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, borderRadius: 26, backgroundColor: 'rgba(255,255,255,.16)', borderWidth: 3, borderColor: 'transparent' },
  active: { borderColor: '#FFC933', backgroundColor: 'rgba(0,0,0,.35)' },
  name: { flex: 1, fontFamily: BODY, fontSize: 16, color: '#fff' },
  count: { minWidth: 34, height: 34, borderRadius: 9, paddingHorizontal: 6, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: DISPLAY, fontSize: 18, color: INK },
  log: { fontFamily: BODY, fontSize: 15, color: '#fff', textAlign: 'center' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, backgroundColor: 'rgba(0,0,0,.28)' },
  turn: { fontFamily: DISPLAY, fontSize: 23, color: '#fff' },
  hint: { fontFamily: BODY, fontSize: 15, color: '#D7EFE5' },
  hand: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingTop: 10 },
  suits: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  suit: { flex: 1, minHeight: 76, borderRadius: 18, backgroundColor: '#EFEDF4', alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: BODY, fontSize: 16, color: INK, textDecorationLine: 'underline' },
});
