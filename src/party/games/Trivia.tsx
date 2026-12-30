import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { tapHeavy } from '../../ui/haptics';
import { BODY, DISPLAY } from '../../ui/theme';
import { TRIVIA_ASK_MS, TRIVIA_REVEAL_MS, type TriviaMove, type TriviaView } from '../logic/trivia';
import { Avatar, Big, FinalScore, Page, Panel, Say, Standings, useNow, type Who } from '../ui/bits';
import type { PartyGameDef, PartyGameProps } from './types';

type Props = PartyGameProps<TriviaView, TriviaMove>;
const LETTERS = ['A', 'B', 'C', 'D'] as const;
const OPTION = [
  { color: '#F9423A', edge: '#B3201C' },
  { color: '#1E88E5', edge: '#0B5FA5' },
  { color: '#C77700', edge: '#8A5200' },
  { color: '#1F9D55', edge: '#126638' },
] as const;

/** All phones open the question at the same moment, so nobody gets a head start. */
function GetReady({ view, now }: { view: TriviaView; now: () => number }) {
  const left = Math.ceil((view.opens - useNow(now, 100)) / 1000);
  return (
    <View style={styles.ready}>
      <Text style={styles.count}>Question {view.i + 1} of {view.of}</Text>
      <Text style={styles.three}>{Math.min(3, Math.max(1, left))}</Text>
      <Text style={styles.count}>Get ready</Text>
    </View>
  );
}
const useOpen = (view: TriviaView, now: () => number) => useNow(now, 100) >= view.opens || view.phase !== 'ask';

function Option({ view, k, tapped, onPress, who }: { view: TriviaView; k: number; tapped?: boolean; onPress?: () => void; who?: Who }) {
  const closed = view.right !== null;
  const right = view.right === k;
  const c = OPTION[k];
  const dim = closed ? !right : tapped === false;
  const pickers = who && view.picks ? view.players.filter((p) => view.picks![p] === k) : [];
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress || tapped !== undefined ? 'button' : 'text'} accessibilityLabel={`${LETTERS[k]}: ${view.options[k]}${closed && right ? ', right answer' : ''}`} accessibilityState={{ selected: !!tapped }}>
      {({ pressed }) => (
        // Only the color fades, so the words and the faces of those who chose it stay readable.
        <View style={[styles.edge, { backgroundColor: dim ? `${c.edge}55` : c.edge }]}>
          <View style={[styles.option, { backgroundColor: dim ? '#2F4BB0' : c.color, transform: [{ translateY: pressed || tapped ? 0 : -5 }] }, (tapped || (closed && right)) && { borderColor: '#fff' }]}>
            <Text style={styles.letter}>{LETTERS[k]}</Text>
            <Text style={styles.optionText}>{view.options[k]}</Text>
            {pickers.map((p) => <Avatar key={p} person={who!(p)} size={28} />)}
          </View>
        </View>
      )}
    </Pressable>
  );
}

function Group({ view, who, now }: Props) {
  const open = useOpen(view, now);
  if (view.phase === 'over') return <FinalScore scores={view.scores} who={who} />;
  if (!open) return <GetReady view={view} now={now} />;
  return (
    <Page>
      <Text style={styles.count}>Question {view.i + 1} of {view.of}</Text>
      <Panel><Big>{view.question}</Big></Panel>
      {LETTERS.map((l, k) => <Option key={l} view={view} k={k} who={who} />)}
      {view.phase === 'ask' ? (
        <View style={styles.answered} accessibilityLabel={`${view.answered.length} of ${view.players.length} have answered`}>
          {view.players.map((p) => <Avatar key={p} person={who(p)} faded={!view.answered.includes(p)} />)}
        </View>
      ) : (
        <>
          <Say style={{ color: '#fff' }}>{view.fastest === null ? 'Nobody got it.' : `${who(view.fastest).name} was the fastest!`}</Say>
          <Standings scores={view.scores} gains={view.gains} who={who} />
        </>
      )}
    </Page>
  );
}

function Mine({ view, me, send, now }: Props) {
  const open = useOpen(view, now);
  /** Shown at once, while the answer is still on its way. */
  const [tap, setTap] = useState<{ i: number; a: number } | null>(null);
  if (!open) return <GetReady view={view} now={now} />;
  const mine = view.mine ?? (tap?.i === view.i ? tap.a : null);
  const answer = async (a: number) => {
    const at = now();
    tapHeavy();
    setTap({ i: view.i, a });
    if ((await send({ t: 'answer', i: view.i, a, at })) === 'offline') setTap(null);
  };
  const gain = view.gains[me] ?? 0;
  return (
    <Page>
      <Panel><Big style={{ fontSize: 23 }}>{view.question}</Big></Panel>
      {LETTERS.map((l, k) => <Option key={l} view={view} k={k} tapped={mine === null ? undefined : mine === k} onPress={mine === null && view.phase === 'ask' ? () => void answer(k) : undefined} />)}
      <Say style={{ color: '#fff', fontSize: 19 }}>
        {view.phase === 'ask' ? (mine === null ? 'Tap fast: speed gives extra points.' : 'Locked in!') : gain ? `Right! +${gain}${view.fastest === me ? ', and you were the fastest' : ''}` : mine === null ? 'Out of time.' : 'Not this time.'}
      </Say>
    </Page>
  );
}

export const triviaGame: PartyGameDef<TriviaView, TriviaMove> = {
  id: 'trivia',
  title: 'Buzzer Trivia',
  tagline: 'Right and fast wins',
  rules: ['Eight questions, four answers each. Everyone answers on their own phone.', 'A right answer gives 100 points, and up to 100 more for speed.', 'The fastest right answer gets 50 extra.'],
  color: '#8DB9FF', edge: '#2F62B8', stage: '#2440A8', onStage: '#fff',
  mine: 'My answer',
  players: (v) => v.players,
  clock: (v) => (v.phase === 'over' ? null : { ends: v.closes, total: v.phase === 'ask' ? TRIVIA_ASK_MS : TRIVIA_REVEAL_MS }),
  Art: ({ size }) => (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M10 66 L10 78 A40 16 0 0 0 90 78 L90 66 Z" fill="#1C1A24" />
      <Ellipse cx="50" cy="66" rx="40" ry="16" fill="#3A3648" />
      <Path d="M24 44 L24 62 A26 11 0 0 0 76 62 L76 44 Z" fill="#B3201C" />
      <Path d="M24 44 A26 24 0 0 1 76 44 A26 11 0 0 1 24 44 Z" fill="#F9423A" />
      <Path d="M34 38 A18 14 0 0 1 48 28" stroke="#FFB199" strokeWidth="5" strokeLinecap="round" fill="none" />
      <Path d="M50 6 L50 14 M22 14 L27 21 M78 14 L73 21" stroke="#1C1A24" strokeWidth="6" strokeLinecap="round" />
    </Svg>
  ),
  Group, Mine,
};

const styles = StyleSheet.create({
  ready: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  three: { fontFamily: DISPLAY, fontSize: 130, lineHeight: 150, color: '#FFC933' },
  count: { fontFamily: BODY, fontSize: 18, color: '#fff', textAlign: 'center' },
  edge: { borderRadius: 18, marginTop: 3 },
  option: { minHeight: 58, borderRadius: 18, borderWidth: 3, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  letter: { fontFamily: DISPLAY, fontSize: 22, color: '#fff', width: 24 },
  optionText: { flex: 1, fontFamily: BODY, fontSize: 18, color: '#fff' },
  answered: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
