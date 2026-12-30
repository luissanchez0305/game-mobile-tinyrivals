import { shuffle } from '../../logic/shuffle';
import { SKETCH_WORDS } from '../data/words';
import { almost, plain, tidy } from './text';
import { leaders, pickFresh, without, type PartyRules, type PlayerId } from './types';

export const SKETCH_PICK_MS = 15_000;
export const SKETCH_DRAW_MS = 80_000;
export const SKETCH_HINT_MS = 40_000;
export const SKETCH_REVEAL_MS = 7_000;
export const GUESS_MAX = 24;
const FOR_ARTIST = 50;

/** text is null when the guess was right, so the feed never shows the word. */
export interface Guess { who: PlayerId; text: string | null }
export interface SketchState {
  players: PlayerId[];
  /** Who draws, turn by turn. */
  artists: PlayerId[];
  t: number;
  phase: 'pick' | 'draw' | 'reveal' | 'over';
  /** Three words per turn, dealt at the start. */
  deck: number[];
  word: number | null;
  hint: boolean;
  guesses: Guess[];
  /** Points of those who got it, in the order they did. */
  solved: Record<PlayerId, number>;
  close: Record<PlayerId, boolean>;
  scores: Record<PlayerId, number>;
  gains: Record<PlayerId, number>;
  /** When the turn ends. `deadline` can come earlier, to give the hint. */
  ends: number;
  deadline: number;
}
export type SketchMove = { t: 'choose'; turn: number; k: number } | { t: 'guess'; turn: number; text: string };
export interface SketchView {
  players: PlayerId[];
  artist: PlayerId;
  t: number;
  of: number;
  phase: SketchState['phase'];
  choices: string[] | null;
  /** The word for the artist, for those who got it, and for everyone afterwards. */
  word: string | null;
  /** The word with blanks. */
  blanks: string | null;
  guesses: Guess[];
  solved: PlayerId[];
  /** My last guess was one letter off. */
  close: boolean;
  scores: Record<PlayerId, number>;
  gains: Record<PlayerId, number>;
  ends: number;
}

export const blanks = (word: string, hint: boolean) => [...word].map((c, i) => (c === ' ' ? ' ' : hint && i === 0 ? c : '_')).join('');

const pick = (s: SketchState, t: number, now: number): SketchState => ({
  ...s, t, phase: 'pick', word: null, hint: false, guesses: [], solved: {}, close: {}, gains: {}, ends: now + SKETCH_PICK_MS, deadline: now + SKETCH_PICK_MS,
});
const choose = (s: SketchState, k: number, now: number): SketchState => ({
  ...s, phase: 'draw', word: s.deck[s.t * 3 + k], ends: now + SKETCH_DRAW_MS, deadline: now + SKETCH_HINT_MS,
});
function reveal(s: SketchState, now: number): SketchState {
  const artist = s.artists[s.t];
  const gains: Record<PlayerId, number> = { ...s.solved };
  const got = Object.keys(s.solved).length;
  if (got > 0 && s.players.includes(artist)) gains[artist] = got * FOR_ARTIST;
  return { ...s, phase: 'reveal', gains, scores: Object.fromEntries(s.players.map((p) => [p, s.scores[p] + (gains[p] ?? 0)])), ends: now + SKETCH_REVEAL_MS, deadline: now + SKETCH_REVEAL_MS };
}
/** Moves on to the next turn whose artist is still here. */
function advance(s: SketchState, now: number): SketchState {
  let t = s.t + 1;
  while (t < s.artists.length && !s.players.includes(s.artists[t])) t++;
  return t < s.artists.length ? pick(s, t, now) : { ...s, phase: 'over' };
}
const allSolved = (s: SketchState) => s.players.every((p) => p === s.artists[s.t] || s.solved[p] !== undefined);

export const sketch: PartyRules<SketchState, SketchMove, SketchView> = {
  min: 2,
  start: (players, ctx, used) => {
    const order = shuffle(players, ctx.random);
    // Small tables go round twice.
    const artists = players.length <= 3 ? [...order, ...order] : order;
    const base: SketchState = {
      players: [...players], artists, t: 0, phase: 'pick', deck: pickFresh(SKETCH_WORDS.length, artists.length * 3, used, ctx.random), word: null, hint: false,
      guesses: [], solved: {}, close: {}, scores: Object.fromEntries(players.map((p) => [p, 0])), gains: {}, ends: 0, deadline: 0,
    };
    return pick(base, 0, ctx.now);
  },
  move: (s, by, m, ctx) => {
    if (m.turn !== s.t || !s.players.includes(by)) return null;
    const artist = s.artists[s.t];
    if (m.t === 'choose') return s.phase === 'pick' && by === artist && [0, 1, 2].includes(m.k) ? choose(s, m.k, ctx.now) : null;
    if (s.phase !== 'draw' || by === artist || s.solved[by] !== undefined) return null;
    const text = tidy(m.text, GUESS_MAX);
    const word = plain(SKETCH_WORDS[s.word!]);
    const guess = plain(text);
    if (!guess) return null;
    if (guess !== word) return { ...s, guesses: [...s.guesses, { who: by, text }].slice(-30), close: { ...s.close, [by]: almost(guess, word) } };
    const left = Math.max(0, s.ends - ctx.now) / SKETCH_DRAW_MS;
    const next = { ...s, guesses: [...s.guesses, { who: by, text: null }].slice(-30), solved: { ...s.solved, [by]: 50 + Math.round(left * 20) * 5 }, close: { ...s.close, [by]: false } };
    return allSolved(next) ? reveal(next, ctx.now) : next;
  },
  timeout: (s, ctx) => {
    if (s.phase === 'pick') return choose(s, 0, ctx.now);
    if (s.phase === 'draw') return s.hint ? reveal(s, ctx.now) : { ...s, hint: true, deadline: s.ends };
    if (s.phase === 'reveal') return advance(s, ctx.now);
    return s;
  },
  leave: (s, who, ctx) => {
    if (!s.players.includes(who) || s.phase === 'over') return s;
    const next = { ...s, players: s.players.filter((p) => p !== who), scores: without(s.scores, who) };
    if (next.players.length < 2) return { ...next, phase: 'over' };
    if (who === s.artists[s.t]) return s.phase === 'pick' ? advance(next, ctx.now) : s.phase === 'draw' ? reveal(next, ctx.now) : next;
    return s.phase === 'draw' && allSolved(next) ? reveal(next, ctx.now) : next;
  },
  view: (s, me) => {
    const artist = s.artists[s.t];
    const word = s.word === null ? null : SKETCH_WORDS[s.word];
    const knows = s.phase === 'reveal' || s.phase === 'over' || me === artist || (me !== null && s.solved[me] !== undefined);
    return {
      players: s.players, artist, t: s.t, of: s.artists.length, phase: s.phase,
      choices: s.phase === 'pick' && me === artist ? s.deck.slice(s.t * 3, s.t * 3 + 3).map((w) => SKETCH_WORDS[w]) : null,
      word: knows ? word : null, blanks: word && blanks(word, s.hint),
      guesses: s.guesses, solved: s.players.filter((p) => s.solved[p] !== undefined), close: me !== null && !!s.close[me],
      scores: s.scores, gains: s.gains, ends: s.ends,
    };
  },
  status: (s) => {
    if (s.phase === 'over') return { deadline: null, waitingFor: [], winners: s.players.length === 1 ? s.players : leaders(s.scores) };
    const artist = s.artists[s.t];
    const waitingFor = s.phase === 'pick' ? [artist] : s.phase === 'draw' ? s.players.filter((p) => p !== artist && s.solved[p] === undefined) : [];
    return { deadline: s.deadline, waitingFor, winners: null };
  },
  used: (s) => s.deck,
};
