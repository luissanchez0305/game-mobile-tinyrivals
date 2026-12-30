import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { DICE_REVEAL_MS, DICE_TURN_MS, FACES, raises, type Bid, type DiceMove, type DiceView } from '../logic/dice';
import { Avatar, Page, Panel, Say } from '../ui/bits';
import type { PartyGameDef, PartyGameProps } from './types';

type Props = PartyGameProps<DiceView, DiceMove>;
const STAGE = '#6E1F2B';

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};
/** face null is a die under a cup. */
export function Die({ face, size, hot }: { face: number | null; size: number; hot?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={face === null ? 'Hidden die' : `${face}`}>
      <Rect x="4" y="4" width="92" height="92" rx="22" fill={face === null ? 'rgba(255,255,255,.22)' : hot ? '#FFC933' : '#fff'} />
      {/* A one is wild, so it stands out. */}
      {face === null ? null : PIPS[face].map(([x, y]) => <Circle key={`${x},${y}`} cx={x} cy={y} r={face === 1 ? 15 : 9.5} fill={face === 1 ? '#E3342B' : INK} />)}
    </Svg>
  );
}

function BidLine({ bid, size }: { bid: Bid; size: number }) {
  return (
    <View style={styles.bid} accessibilityLabel={`${bid.n} times ${bid.face}`}>
      <Text style={{ fontFamily: DISPLAY, fontSize: size, color: '#fff' }}>{bid.n} ×</Text>
      <Die face={bid.face} size={size * 1.05} />
    </View>
  );
}

function Group({ view, who }: Props) {
  const { bid, reveal } = view;
  return (
    <Page>
      <View style={styles.centre}>
        {bid ? <Text style={styles.small}>{who(bid.by).name} says there are at least</Text> : <Text style={styles.turn}>{who(view.turn).name} starts the bidding</Text>}
        {bid ? <BidLine bid={bid} size={52} /> : null}
        {reveal && bid ? (
          <>
            <Text style={styles.turn}>{who(reveal.caller).name} did not believe it. There {reveal.count === 1 ? 'is' : 'are'} {reveal.count}!</Text>
            <Text style={styles.small}>{who(reveal.loser).name} loses a die.</Text>
          </>
        ) : <Text style={styles.small}>{view.total} dice on the table. Ones count as anything.</Text>}
      </View>
      {view.order.map((p) => {
        const on = view.phase === 'bid' && view.turn === p;
        return (
          <View key={p} style={[styles.seat, on && styles.active]} accessibilityLabel={`${who(p).name}, ${view.counts[p]} dice${on ? ', to bid' : ''}`}>
            <Avatar person={who(p)} />
            <Text style={styles.name} numberOfLines={1}>{who(p).name}</Text>
            <View style={styles.row}>
              {Array.from({ length: view.counts[p] }, (_, i) => {
                const face = view.shown?.[p]?.[i] ?? null;
                return <Die key={i} face={face} size={30} hot={face !== null && (face === 1 || face === bid?.face)} />;
              })}
            </View>
          </View>
        );
      })}
      {view.out.length ? <Text style={styles.small}>Out: {view.out.map((p) => who(p).name).join(', ')}</Text> : null}
    </Page>
  );
}

/** Starts on the lowest bid that is allowed. */
function Bidding({ bid, total, busy, send }: { bid: Bid | null; total: number; busy: boolean; send: Props['send'] }) {
  const [n, setN] = useState(bid === null ? 1 : bid.face < 6 ? bid.n : Math.min(total, bid.n + 1));
  const [face, setFace] = useState(bid === null || bid.face === 6 ? 2 : bid.face + 1);
  const step = (d: number, label: string) => (
    <Pressable onPress={() => setN(Math.min(total, Math.max(bid?.n ?? 1, n + d)))} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.step, pressed && { opacity: 0.6 }]}>
      <Text style={styles.stepText}>{d > 0 ? '+' : '–'}</Text>
    </Pressable>
  );
  return (
    <Panel style={{ gap: 14 }}>
      <View style={styles.stepper}>
        {step(-1, 'Fewer dice')}
        <Text style={styles.n} accessibilityLiveRegion="polite">{n}</Text>
        {step(1, 'More dice')}
      </View>
      <View style={styles.faces}>
        {FACES.map((f) => (
          <Pressable key={f} onPress={() => setFace(f)} accessibilityRole="button" accessibilityState={{ selected: f === face }} accessibilityLabel={`Face ${f}`} style={[styles.face, f === face && { backgroundColor: '#FFC933' }]}><Die face={f} size={40} /></Pressable>
        ))}
      </View>
      <ToyButton label={`Bid ${n} × ${face}`} onPress={() => void send({ t: 'bid', n, face })} disabled={busy || !raises(bid, n, face)} color="#37D67A" edge="#16874A" />
      {bid ? <ToyButton label="Liar!" onPress={() => void send({ t: 'liar' })} disabled={busy} color="#F9423A" edge="#B3201C" textColor="#fff" /> : null}
    </Panel>
  );
}

function Mine({ view, me, who, send, busy }: Props) {
  const my = view.phase === 'bid' && view.turn === me;
  const { bid, reveal } = view;
  return (
    <Page>
      <View style={styles.centre}>
        <Text style={styles.small}>Only you see these</Text>
        <View style={[styles.row, { gap: 8 }]}>{view.mine.map((d, i) => <Die key={i} face={d} size={54} hot={bid !== null && (d === 1 || d === bid.face)} />)}</View>
      </View>
      {bid ? (
        <View style={[styles.seat, { justifyContent: 'center' }]}>
          <Avatar person={who(bid.by)} />
          <Text style={[styles.name, styles.hug]}>{bid.by === me ? 'You bid' : `${who(bid.by).name} bid`}</Text>
          <BidLine bid={bid} size={30} />
        </View>
      ) : null}
      {my ? <Bidding key={`${bid?.n}-${bid?.face}`} bid={bid} total={view.total} busy={busy} send={send} /> : (
        <Say style={{ color: '#fff' }}>
          {reveal ? (reveal.loser === me ? 'You lose a die.' : `${who(reveal.loser).name} loses a die. See the group view for all the dice.`) : `${who(view.turn).name} is thinking.`}
        </Say>
      )}
    </Page>
  );
}

export const diceGame: PartyGameDef<DiceView, DiceMove> = {
  id: 'dice',
  title: "Liar's Dice",
  tagline: 'Bluff about your dice',
  rules: [
    'Everyone rolls in secret. Bid how many dice of one number there are on the whole table, for example three fives.',
    'Ones are wild: they count as every number.',
    'The next player bids higher, with more dice or a higher number, or taps Liar!',
    'Then all dice are shown. If the bid was right, the doubter loses a die. If not, the bidder does. The last one with dice wins.',
  ],
  color: '#FFA552', edge: '#B5601A', stage: STAGE, onStage: '#fff',
  mine: 'My dice',
  players: (v) => (v.phase === 'reveal' ? Object.keys(v.shown ?? {}).map(Number) : v.order),
  clock: (v) => (v.phase === 'over' ? null : { ends: v.deadline, total: v.phase === 'bid' ? DICE_TURN_MS : DICE_REVEAL_MS }),
  Art: ({ size }) => (
    <View style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', left: size * 0.02, top: size * 0.1, transform: [{ rotate: '-12deg' }] }}><Die face={5} size={size * 0.56} /></View>
      <View style={{ position: 'absolute', right: size * 0.02, bottom: size * 0.08, transform: [{ rotate: '14deg' }] }}><Die face={1} size={size * 0.52} /></View>
    </View>
  ),
  Group, Mine,
};

const styles = StyleSheet.create({
  centre: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  small: { fontFamily: BODY, fontSize: 16, color: '#FFE3D3', textAlign: 'center' },
  turn: { fontFamily: DISPLAY, fontSize: 23, color: '#fff', textAlign: 'center' },
  bid: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  seat: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 26, backgroundColor: 'rgba(255,255,255,.12)', borderWidth: 3, borderColor: 'transparent' },
  active: { borderColor: '#FFC933', backgroundColor: 'rgba(0,0,0,.3)' },
  name: { flex: 1, fontFamily: BODY, fontSize: 17, color: '#fff' },
  hug: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  step: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#EFEDF4', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: DISPLAY, fontSize: 32, lineHeight: 38, color: INK },
  n: { fontFamily: DISPLAY, fontSize: 46, minWidth: 64, textAlign: 'center', color: INK },
  faces: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  face: { flex: 1, minHeight: 56, borderRadius: 16, backgroundColor: '#DAD6E4', alignItems: 'center', justifyContent: 'center' },
});
