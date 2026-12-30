import { shuffle } from '../../logic/shuffle';
import { QUESTIONS } from '../data/questions';
import { leaders, pickFresh, without, type PartyRules, type PlayerId } from './types';

export const TRIVIA_ROUNDS = 8;
/** Time for a new question to reach every phone, so that all of them open it at the same moment. */
export const TRIVIA_READY_MS = 3_500;
export const TRIVIA_ASK_MS = 15_000;
/** An answer tapped in the last second still needs time to arrive. */
const GRACE_MS = 1_500;
export const TRIVIA_REVEAL_MS = 6_500;
const RIGHT = 100;
const SPEED = 100;
const FASTEST = 50;

export interface TriviaAnswer { a: number; ms: number }
export interface TriviaState {
  players: PlayerId[];
  /** Question numbers. */
  qs: number[];
  /** Order in which each question shows its options. Option 0 is the right one. */
  mix: number[][];
  i: number;
  phase: 'ask' | 'reveal' | 'over';
  opens: number;
  answers: Record<PlayerId, TriviaAnswer>;
  scores: Record<PlayerId, number>;
  gains: Record<PlayerId, number>;
  fastest: PlayerId | null;
  deadline: number;
}
/** `at` is when the finger landed, in server time, so a slow connection does not cost points. */
export interface TriviaMove { t: 'answer'; i: number; a: number; at: number }
export interface TriviaView {
  players: PlayerId[];
  i: number;
  of: number;
  phase: TriviaState['phase'];
  opens: number;
  closes: number;
  question: string;
  options: string[];
  answered: PlayerId[];
  mine: number | null;
  /** Only once the question is closed. */
  right: number | null;
  picks: Record<PlayerId, number> | null;
  gains: Record<PlayerId, number>;
  fastest: PlayerId | null;
  scores: Record<PlayerId, number>;
}

const open = (s: TriviaState, i: number, now: number): TriviaState => ({
  ...s, i, phase: 'ask', opens: now + TRIVIA_READY_MS, answers: {}, gains: {}, fastest: null, deadline: now + TRIVIA_READY_MS + TRIVIA_ASK_MS + GRACE_MS,
});
const rightAt = (s: TriviaState) => s.mix[s.i].indexOf(0);

function reveal(s: TriviaState, now: number): TriviaState {
  const right = s.players.filter((p) => s.answers[p]?.a === rightAt(s)).sort((a, b) => s.answers[a].ms - s.answers[b].ms);
  const gains: Record<PlayerId, number> = {};
  for (const p of right) gains[p] = RIGHT + Math.round(SPEED * (1 - s.answers[p].ms / TRIVIA_ASK_MS)) + (p === right[0] ? FASTEST : 0);
  const scores = Object.fromEntries(s.players.map((p) => [p, s.scores[p] + (gains[p] ?? 0)]));
  return { ...s, phase: 'reveal', gains, scores, fastest: right[0] ?? null, deadline: now + TRIVIA_REVEAL_MS };
}

export const trivia: PartyRules<TriviaState, TriviaMove, TriviaView> = {
  min: 2,
  start: (players, ctx, used) => {
    const qs = pickFresh(QUESTIONS.length, TRIVIA_ROUNDS, used, ctx.random);
    const base: TriviaState = {
      players: [...players], qs, mix: qs.map(() => shuffle([0, 1, 2, 3], ctx.random)), i: 0, phase: 'ask', opens: 0, answers: {},
      scores: Object.fromEntries(players.map((p) => [p, 0])), gains: {}, fastest: null, deadline: 0,
    };
    return open(base, 0, ctx.now);
  },
  move: (s, by, m, ctx) => {
    if (s.phase !== 'ask' || m.i !== s.i || !s.players.includes(by) || s.answers[by] || !(m.a >= 0 && m.a < 4)) return null;
    // A phone can neither answer before the question opens nor claim a time after now.
    const at = Math.min(Math.max(m.at, s.opens), Math.max(ctx.now, s.opens));
    const next = { ...s, answers: { ...s.answers, [by]: { a: m.a, ms: Math.min(at - s.opens, TRIVIA_ASK_MS) } } };
    return s.players.every((p) => next.answers[p]) ? reveal(next, ctx.now) : next;
  },
  timeout: (s, ctx) => {
    if (s.phase === 'ask') return reveal(s, ctx.now);
    if (s.phase === 'reveal') return s.i + 1 < s.qs.length ? open(s, s.i + 1, ctx.now) : { ...s, phase: 'over' };
    return s;
  },
  leave: (s, who, ctx) => {
    if (!s.players.includes(who) || s.phase === 'over') return s;
    const next = { ...s, players: s.players.filter((p) => p !== who), scores: without(s.scores, who), answers: without(s.answers, who) };
    if (next.players.length < 2) return { ...next, phase: 'over' };
    return s.phase === 'ask' && next.players.every((p) => next.answers[p]) ? reveal(next, ctx.now) : next;
  },
  view: (s, me) => {
    const q = QUESTIONS[s.qs[s.i]];
    const closed = s.phase !== 'ask';
    return {
      players: s.players, i: s.i, of: s.qs.length, phase: s.phase, opens: s.opens, closes: s.phase === 'ask' ? s.opens + TRIVIA_ASK_MS : s.deadline,
      question: q[0], options: s.mix[s.i].map((k) => q[1 + k]),
      answered: s.players.filter((p) => s.answers[p]), mine: me === null ? null : (s.answers[me]?.a ?? null),
      right: closed ? rightAt(s) : null, picks: closed ? Object.fromEntries(Object.entries(s.answers).map(([p, x]) => [p, x.a])) : null,
      gains: s.gains, fastest: s.fastest, scores: s.scores,
    };
  },
  status: (s) =>
    s.phase === 'over'
      ? { deadline: null, waitingFor: [], winners: s.players.length === 1 ? s.players : leaders(s.scores) }
      : { deadline: s.deadline, waitingFor: s.phase === 'ask' ? s.players.filter((p) => !s.answers[p]) : [], winners: null },
  used: (s) => s.qs,
};
