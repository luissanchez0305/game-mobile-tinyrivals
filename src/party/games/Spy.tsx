import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { tapLight } from '../../ui/haptics';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { CLUE_MAX, SPY_CLUE_MS, SPY_GUESS_MS, SPY_REVEAL_MS, SPY_VOTE_MS, clueProblem, type SpyMove, type SpyView } from '../logic/spy';
import { Avatar, Big, FinalScore, Page, Panel, Say, Standings, type Who } from '../ui/bits';
import type { PartyGameDef, PartyGameProps } from './types';

type Props = PartyGameProps<SpyView, SpyMove>;

/** Everyone may know the topic, the spy included. */
const Topic = ({ name }: { name: string }) => <View style={styles.topic}><Text style={styles.topicText} accessibilityLabel={`Topic: ${name}`}>{name}</Text></View>;

function Clues({ view, who }: { view: SpyView; who: Who }) {
  return (
    <>
      {view.players.map((p) => {
        const next = view.phase === 'clue' && view.queue[0] === p;
        const said = view.clues.filter((c) => c.who === p);
        const against = view.votes ? view.players.filter((v) => view.votes![v] === p) : [];
        return (
          <View key={p} style={[styles.seat, next && styles.active]}>
            <Avatar person={who(p)} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{who(p).name}{view.spy === p ? ' (the spy)' : ''}</Text>
              {said.length ? <Text style={styles.clue}>{said.map((c) => c.text ?? 'no clue').join(', ')}</Text> : next ? <Text style={[styles.soft, { textAlign: 'left' }]}>is thinking of a clue</Text> : null}
            </View>
            {view.phase === 'vote' && view.voted.includes(p) ? <Text style={styles.soft}>voted</Text> : null}
            {against.map((v) => <Avatar key={v} person={who(v)} size={26} />)}
          </View>
        );
      })}
    </>
  );
}

function outcome(view: SpyView, who: Who): string {
  if (view.spy === null) return '';
  const name = who(view.spy).name;
  if (!view.players.includes(view.spy)) return `${name} was the spy, and left.`;
  if (!view.caught) return `${name} was the spy and got away!`;
  return view.guess === view.word ? `You caught ${name}, but the spy knew the word!` : `You caught ${name}, the spy!`;
}

function Group({ view, who }: Props) {
  if (view.phase === 'over') return <FinalScore scores={view.scores} who={who} />;
  const done = view.phase === 'reveal';
  return (
    <Page>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text style={styles.soft}>Round {view.round + 1} of {view.of}</Text>
        <Topic name={view.topic} />
        <Text style={styles.head}>
          {view.phase === 'clue' ? 'One of you does not know the word' : view.phase === 'vote' ? 'Who is the spy? Vote!' : view.phase === 'guess' ? `Caught! Can ${who(view.spy!).name} name the word?` : outcome(view, who)}
        </Text>
        {done ? <Text style={styles.head}>The word was {view.word}.</Text> : null}
      </View>
      <Clues view={view} who={who} />
      {done || view.round > 0 ? <Standings scores={view.scores} gains={done ? view.gains : undefined} who={who} /> : null}
    </Page>
  );
}

/** Covered until tapped, because the person next to you may be the spy. */
function Secret({ view }: { view: SpyView }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => { tapLight(); setOpen(!open); }} accessibilityRole="button" accessibilityLabel={open ? 'Hide your secret card' : 'Show your secret card'}>
      <View style={[styles.secret, { backgroundColor: !open ? '#4B3F86' : view.iAmSpy ? '#F9423A' : '#fff' }]}>
        {!open ? <Text style={[styles.word, { color: '#fff' }]}>Tap to look</Text> : (
          <>
            <Text style={[styles.word, { color: view.iAmSpy ? '#fff' : INK }]}>{view.iAmSpy ? 'You are the spy' : view.word}</Text>
            <Text style={[styles.under, { color: view.iAmSpy ? '#fff' : '#4A4756' }]}>{view.iAmSpy ? 'Act as if you knew the word.' : 'The spy does not know this word.'} Tap to hide.</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

function ClueForm({ view, send, busy }: Pick<Props, 'view' | 'send' | 'busy'>) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async () => {
    const wrong = clueProblem(text, view.word, view.clues);
    setProblem(wrong);
    if (!wrong && (await send({ t: 'clue', text })) === 'ok') setText('');
  };
  return (
    <Panel style={{ gap: 10 }}>
      <Big>Your turn: one word</Big>
      <TextInput value={text} onChangeText={setText} onSubmitEditing={() => void submit()} placeholder="Your clue" placeholderTextColor="#75718A" maxLength={CLUE_MAX} autoCorrect={false} returnKeyType="send" accessibilityLabel="Your clue" style={styles.input} />
      {problem ? <Text style={styles.problem} accessibilityLiveRegion="polite">{problem}</Text> : null}
      <ToyButton label="Give clue" onPress={() => void submit()} disabled={busy} color="#37D67A" edge="#16874A" />
    </Panel>
  );
}

function Mine({ view, me, who, send, busy }: Props) {
  const done = view.phase === 'reveal' || view.phase === 'over';
  const gain = view.gains[me] ?? 0;
  if (view.choices)
    return (
      <Page>
        <Panel style={{ gap: 10 }}>
          <Big>They caught you! Which word was it?</Big>
          <Say>The topic is {view.topic}.</Say>
          <View style={styles.choices}>
            {view.choices.map((w, k) => <ToyButton key={w} label={w} size={18} onPress={() => void send({ t: 'guess', k })} disabled={busy} color="#B9A3FF" edge="#6A4FC4" style={styles.choice} />)}
          </View>
        </Panel>
        <Clues view={view} who={who} />
      </Page>
    );
  return (
    <Page>
      <Topic name={view.topic} />
      {done ? (
        <Panel style={{ gap: 6 }}>
          <Big>{outcome(view, who)}</Big>
          <Say>The word was {view.word}. {gain ? `You get ${gain} ${gain === 1 ? 'point' : 'points'}.` : 'No points for you this round.'}</Say>
        </Panel>
      ) : <Secret key={`card${view.round}`} view={view} />}
      {view.phase === 'clue' && view.queue[0] === me ? <ClueForm key={`clue${view.clues.length}`} view={view} send={send} busy={busy} /> : null}
      {view.phase === 'clue' && view.queue[0] !== me ? <Text style={styles.soft}>{who(view.queue[0]).name} is thinking of a clue.</Text> : null}
      {view.phase === 'vote' ? (
        <Panel style={{ gap: 10 }}>
          <Big>Who is the spy?</Big>
          {view.players.filter((p) => p !== me).map((p) => (
            <Pressable key={p} onPress={() => void send({ t: 'vote', who: p })} disabled={busy} accessibilityRole="button" accessibilityLabel={`Vote for ${who(p).name}`} accessibilityState={{ selected: view.myVote === p }} style={({ pressed }) => [styles.vote, view.myVote === p && { backgroundColor: '#FFC933' }, pressed && { opacity: 0.7 }]}>
              <Avatar person={who(p)} />
              <View style={{ flex: 1 }}>
                <Text style={styles.voteName}>{who(p).name}</Text>
                <Text style={styles.voteClue}>{view.clues.filter((c) => c.who === p).map((c) => c.text ?? 'no clue').join(', ')}</Text>
              </View>
            </Pressable>
          ))}
          <Say style={{ fontSize: 15 }}>{view.myVote === null ? 'Talk it over, then tap a name.' : 'You can still change your vote until everyone has voted.'}</Say>
        </Panel>
      ) : null}
      {view.phase === 'guess' ? <Text style={styles.soft}>The spy is choosing a word.</Text> : null}
      {view.phase === 'clue' || view.phase === 'guess' ? <Clues view={view} who={who} /> : null}
    </Page>
  );
}

const TOTAL = { clue: SPY_CLUE_MS, vote: SPY_VOTE_MS, guess: SPY_GUESS_MS, reveal: SPY_REVEAL_MS } as const;

export const spyGame: PartyGameDef<SpyView, SpyMove> = {
  id: 'spy',
  title: 'Find the Spy',
  tagline: 'One of you is bluffing',
  rules: [
    'Everyone gets the same secret word, except the spy, who only sees the topic.',
    'Take turns giving a one-word clue: enough to show you know it, not so much that the spy finds out.',
    'Then vote. A right vote gives 1 point. A spy who gets away gets 3.',
    'A caught spy may guess the word. If the guess is right the spy gets 2 points, if not everyone else gets 1.',
  ],
  color: '#B9A3FF', edge: '#6A4FC4', stage: '#2A2440', onStage: '#fff',
  mine: 'My secret',
  players: (v) => v.players,
  clock: (v) => (v.phase === 'over' ? null : { ends: v.deadline, total: TOTAL[v.phase] }),
  Art: ({ size }) => (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="60" r="31" fill="#FFD9B8" />
      <Path d="M22 38 L28 14 Q50 4 72 14 L78 38 Z" fill="#2A2440" />
      <Path d="M8 42 Q50 26 92 42 Q50 52 8 42 Z" fill="#1C1A24" />
      <Path d="M27 31 Q50 23 73 31" stroke="#F9423A" strokeWidth="6" fill="none" />
      <Circle cx="37" cy="58" r="11" fill="#1C1A24" />
      <Circle cx="63" cy="58" r="11" fill="#1C1A24" />
      <Path d="M46 57 L54 57" stroke="#1C1A24" strokeWidth="5" />
      <Path d="M41 77 Q52 84 61 74" stroke="#1C1A24" strokeWidth="4.5" strokeLinecap="round" fill="none" />
    </Svg>
  ),
  Group, Mine,
};

const styles = StyleSheet.create({
  topic: { alignSelf: 'center', backgroundColor: '#FFC933', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 6 },
  topicText: { fontFamily: DISPLAY, fontSize: 26, color: INK },
  head: { fontFamily: DISPLAY, fontSize: 21, color: '#fff', textAlign: 'center' },
  soft: { fontFamily: BODY, fontSize: 15, color: '#CFC6EE', textAlign: 'center' },
  seat: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 26, backgroundColor: 'rgba(255,255,255,.1)', borderWidth: 3, borderColor: 'transparent' },
  active: { borderColor: '#FFC933' },
  name: { fontFamily: BODY, fontSize: 15, color: '#CFC6EE' },
  clue: { fontFamily: DISPLAY, fontSize: 20, color: '#fff' },
  secret: { minHeight: 128, borderRadius: 26, alignItems: 'center', justifyContent: 'center', padding: 16, gap: 6 },
  word: { fontFamily: DISPLAY, fontSize: 34, textAlign: 'center' },
  under: { fontFamily: BODY, fontSize: 15, textAlign: 'center' },
  input: { minHeight: 54, borderRadius: 16, borderWidth: 3, borderColor: '#B9A3FF', paddingHorizontal: 14, fontFamily: BODY, fontSize: 20, color: INK },
  problem: { fontFamily: BODY, fontSize: 15, color: '#B3201C', textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { flexGrow: 1, flexBasis: '45%' },
  vote: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, borderRadius: 18, padding: 8, backgroundColor: '#EFEDF4' },
  voteName: { fontFamily: DISPLAY, fontSize: 18, color: INK },
  voteClue: { fontFamily: BODY, fontSize: 15, color: '#4A4756' },
});
