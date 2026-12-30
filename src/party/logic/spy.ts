import { shuffle } from '../../logic/shuffle';
import { TOPICS } from '../data/words';
import { plain, tidy } from './text';
import { leaders, pickFresh, without, type Ctx, type PartyRules, type PlayerId } from './types';

export const SPY_ROUNDS = 3;
export const SPY_CLUE_MS = 45_000;
export const SPY_VOTE_MS = 45_000;
export const SPY_GUESS_MS = 25_000;
export const SPY_REVEAL_MS = 11_000;
export const CLUE_MAX = 20;
/** Words are numbered topic * 100 + position, so one number says both. */
const topicOf = (word: number) => TOPICS[Math.floor(word / 100)];
export const wordText = (word: number) => topicOf(word).words[word % 100];
const ALL_WORDS = TOPICS.flatMap((t, i) => t.words.map((_, k) => i * 100 + k));

/** text is null when the player ran out of time. */
export interface Clue { who: PlayerId; text: string | null }
export interface SpyState {
  players: PlayerId[];
  round: number;
  phase: 'clue' | 'vote' | 'guess' | 'reveal' | 'over';
  spy: PlayerId;
  /** One word per round. */
  words: number[];
  /** Who still has to give a clue. The first one is next. */
  queue: PlayerId[];
  clues: Clue[];
  votes: Record<PlayerId, PlayerId>;
  caught: boolean;
  /** What a caught spy may choose from. */
  choices: number[];
  guess: number | null;
  scores: Record<PlayerId, number>;
  gains: Record<PlayerId, number>;
  deadline: number;
}
export type SpyMove = { t: 'clue'; text: string } | { t: 'vote'; who: PlayerId } | { t: 'guess'; k: number };
export interface SpyView {
  players: PlayerId[];
  round: number;
  of: number;
  phase: SpyState['phase'];
  topic: string;
  /** null for the spy and for people watching, until the round is over. */
  word: string | null;
  iAmSpy: boolean;
  queue: PlayerId[];
  clues: Clue[];
  voted: PlayerId[];
  myVote: PlayerId | null;
  votes: Record<PlayerId, PlayerId> | null;
  /** Known to all once the votes are in. */
  spy: PlayerId | null;
  caught: boolean;
  choices: string[] | null;
  guess: string | null;
  scores: Record<PlayerId, number>;
  gains: Record<PlayerId, number>;
  deadline: number;
}

/** Why a clue is refused, or null. The spy is never told that a clue is the word itself: that would give it away. */
export function clueProblem(text: string, word: string | null, clues: readonly Clue[]): string | null {
  const p = plain(text);
  if (!p) return 'Type a clue first.';
  if (word && (p.includes(plain(word)) || (p.length > 2 && plain(word).includes(p)))) return 'That gives the word away.';
  if (clues.some((c) => c.text && plain(c.text) === p)) return 'Somebody already said that.';
  return null;
}

function deal(s: SpyState, round: number, ctx: Ctx): SpyState {
  const order = shuffle(s.players, ctx.random);
  return {
    ...s, round, phase: 'clue', spy: s.players[Math.floor(ctx.random() * s.players.length)],
    // One clue each says little at a small table.
    queue: s.players.length <= 4 ? [...order, ...order] : order,
    clues: [], votes: {}, caught: false, choices: [], guess: null, gains: {}, deadline: ctx.now + SPY_CLUE_MS,
  };
}
const nextClue = (s: SpyState, now: number): SpyState => {
  const queue = s.queue.slice(1);
  return queue.length ? { ...s, queue, deadline: now + SPY_CLUE_MS } : { ...s, queue, phase: 'vote', deadline: now + SPY_VOTE_MS };
};
function score(s: SpyState, now: number): SpyState {
  const word = s.words[s.round];
  const gains: Record<PlayerId, number> = {};
  for (const p of s.players) {
    if (p === s.spy) gains[p] = !s.caught ? 3 : s.guess === word ? 2 : 0;
    else gains[p] = (s.votes[p] === s.spy ? 1 : 0) + (s.caught && s.guess !== word ? 1 : 0);
  }
  return { ...s, phase: 'reveal', gains, scores: Object.fromEntries(s.players.map((p) => [p, s.scores[p] + gains[p]])), deadline: now + SPY_REVEAL_MS };
}
/** The player with the most votes is accused. A tie accuses nobody. */
export function accused(votes: Record<PlayerId, PlayerId>): PlayerId | null {
  const tally = new Map<PlayerId, number>();
  for (const v of Object.values(votes)) tally.set(v, (tally.get(v) ?? 0) + 1);
  const best = Math.max(0, ...tally.values());
  const top = [...tally].filter(([, n]) => n === best);
  return top.length === 1 ? top[0][0] : null;
}
function countVotes(s: SpyState, ctx: Ctx): SpyState {
  if (accused(s.votes) !== s.spy) return score({ ...s, caught: false }, ctx.now);
  const word = s.words[s.round];
  const topic = Math.floor(word / 100);
  const rest = shuffle(topicOf(word).words.map((_, k) => topic * 100 + k).filter((w) => w !== word), ctx.random).slice(0, 7);
  return { ...s, caught: true, phase: 'guess', choices: shuffle([word, ...rest], ctx.random), deadline: ctx.now + SPY_GUESS_MS };
}

export const spy: PartyRules<SpyState, SpyMove, SpyView> = {
  min: 3,
  start: (players, ctx, used) => {
    const taken = used.map((w) => ALL_WORDS.indexOf(w));
    const base: SpyState = {
      players: [...players], round: 0, phase: 'clue', spy: players[0], words: pickFresh(ALL_WORDS.length, SPY_ROUNDS, taken, ctx.random).map((i) => ALL_WORDS[i]),
      queue: [], clues: [], votes: {}, caught: false, choices: [], guess: null, scores: Object.fromEntries(players.map((p) => [p, 0])), gains: {}, deadline: 0,
    };
    return deal(base, 0, ctx);
  },
  move: (s, by, m, ctx) => {
    if (!s.players.includes(by)) return null;
    if (m.t === 'clue') {
      const text = tidy(m.text, CLUE_MAX);
      if (s.phase !== 'clue' || s.queue[0] !== by || clueProblem(text, by === s.spy ? null : wordText(s.words[s.round]), s.clues)) return null;
      return nextClue({ ...s, clues: [...s.clues, { who: by, text }] }, ctx.now);
    }
    if (m.t === 'vote') {
      if (s.phase !== 'vote' || m.who === by || !s.players.includes(m.who)) return null;
      const next = { ...s, votes: { ...s.votes, [by]: m.who } };
      return s.players.every((p) => next.votes[p] !== undefined) ? countVotes(next, ctx) : next;
    }
    if (s.phase !== 'guess' || by !== s.spy || s.choices[m.k] === undefined) return null;
    return score({ ...s, guess: s.choices[m.k] }, ctx.now);
  },
  timeout: (s, ctx) => {
    switch (s.phase) {
      case 'clue': return nextClue({ ...s, clues: [...s.clues, { who: s.queue[0], text: null }] }, ctx.now);
      case 'vote': return countVotes(s, ctx);
      case 'guess': return score(s, ctx.now);
      case 'reveal': return s.round + 1 < s.words.length ? deal(s, s.round + 1, ctx) : { ...s, phase: 'over' };
      case 'over': return s;
    }
  },
  leave: (s, who, ctx) => {
    if (!s.players.includes(who) || s.phase === 'over') return s;
    const wasNext = s.queue[0] === who;
    const votes = Object.fromEntries(Object.entries(s.votes).filter(([by, v]) => Number(by) !== who && v !== who));
    const next: SpyState = { ...s, players: s.players.filter((p) => p !== who), scores: without(s.scores, who), queue: s.queue.filter((p) => p !== who), votes };
    if (next.players.length < 3) return { ...next, phase: 'over' };
    // Without its spy the round means nothing. Show who it was and deal the next one.
    if (who === s.spy && s.phase !== 'reveal') return { ...next, phase: 'reveal', gains: {}, votes: {}, deadline: ctx.now + SPY_REVEAL_MS };
    if (s.phase === 'clue' && next.queue.length === 0) return { ...next, phase: 'vote', deadline: ctx.now + SPY_VOTE_MS };
    if (s.phase === 'clue' && wasNext) return { ...next, deadline: ctx.now + SPY_CLUE_MS };
    if (s.phase === 'vote' && next.players.every((p) => votes[p] !== undefined)) return countVotes(next, ctx);
    return next;
  },
  view: (s, me) => {
    const done = s.phase === 'reveal' || s.phase === 'over';
    const iAmSpy = me === s.spy;
    const word = s.words[s.round];
    return {
      players: s.players, round: s.round, of: s.words.length, phase: s.phase, topic: topicOf(word).name,
      word: done || (me !== null && s.players.includes(me) && !iAmSpy) ? wordText(word) : null, iAmSpy,
      queue: s.queue, clues: s.clues, voted: s.players.filter((p) => s.votes[p] !== undefined), myVote: me === null ? null : (s.votes[me] ?? null),
      votes: done || s.phase === 'guess' ? s.votes : null, spy: done || s.phase === 'guess' ? s.spy : null, caught: s.caught,
      choices: s.phase === 'guess' && iAmSpy ? s.choices.map(wordText) : null, guess: s.guess === null ? null : wordText(s.guess),
      scores: s.scores, gains: s.gains, deadline: s.deadline,
    };
  },
  status: (s) => {
    if (s.phase === 'over') return { deadline: null, waitingFor: [], winners: leaders(s.scores) };
    const waitingFor = s.phase === 'clue' ? [s.queue[0]] : s.phase === 'vote' ? s.players.filter((p) => s.votes[p] === undefined) : s.phase === 'guess' ? [s.spy] : [];
    return { deadline: s.deadline, waitingFor, winners: null };
  },
  used: (s) => s.words,
};
