import { MAX_MISSED, without, type Ctx, type PartyRules, type PlayerId } from './types';

export const DICE_TURN_MS = 45_000;
export const DICE_REVEAL_MS = 9_000;
export interface Bid { by: PlayerId; n: number; face: number }
export interface DiceState {
  /** Players who still have dice, in seating order. */
  order: PlayerId[];
  dice: Record<PlayerId, number[]>;
  turn: PlayerId;
  bid: Bid | null;
  phase: 'bid' | 'reveal' | 'over';
  reveal: { caller: PlayerId; count: number; loser: PlayerId } | null;
  /** Out of dice, first one out first. */
  out: PlayerId[];
  missed: Record<PlayerId, number>;
  deadline: number;
}
export type DiceMove = { t: 'bid'; n: number; face: number } | { t: 'liar' };
export interface DiceView {
  order: PlayerId[];
  counts: Record<PlayerId, number>;
  total: number;
  turn: PlayerId;
  bid: Bid | null;
  phase: DiceState['phase'];
  reveal: DiceState['reveal'];
  out: PlayerId[];
  deadline: number;
  mine: number[];
  /** Everyone's dice, only while the cups are up. */
  shown: Record<PlayerId, number[]> | null;
}

/** Bids are on 2 to 6. Ones count as every face. */
export const FACES = [2, 3, 4, 5, 6] as const;
export const countFace = (dice: Record<PlayerId, number[]>, face: number) => Object.values(dice).flat().filter((d) => d === face || d === 1).length;
/** More dice of any face, or as many of a higher face. */
export const raises = (bid: Bid | null, n: number, face: number) => bid === null || n > bid.n || (n === bid.n && face > bid.face);

const roll = (count: number, random: () => number) => Array.from({ length: count }, () => 1 + Math.floor(random() * 6)).sort((a, b) => a - b);
const after = (order: PlayerId[], from: PlayerId) => order[(order.indexOf(from) + 1) % order.length];
const total = (s: DiceState) => s.order.reduce((n, p) => n + s.dice[p].length, 0);

function rollAll(s: DiceState, starter: PlayerId, ctx: Ctx): DiceState {
  return {
    ...s, dice: Object.fromEntries(s.order.map((p) => [p, roll(s.dice[p].length, ctx.random)])), turn: starter, bid: null, reveal: null, phase: 'bid', deadline: ctx.now + DICE_TURN_MS,
  };
}
function call(s: DiceState, caller: PlayerId, ctx: Ctx): DiceState {
  const bid = s.bid!;
  const count = countFace(s.dice, bid.face);
  return { ...s, phase: 'reveal', reveal: { caller, count, loser: count >= bid.n ? caller : bid.by }, deadline: ctx.now + DICE_REVEAL_MS };
}
/** Takes a die from the loser, who starts the next round if they are still in. */
function settle(s: DiceState, ctx: Ctx): DiceState {
  const loser = s.reveal!.loser;
  // The loser left while the cups were up.
  if (!s.order.includes(loser)) return rollAll(s, s.order.includes(s.turn) ? s.turn : s.order[0], ctx);
  const dice = { ...s.dice, [loser]: s.dice[loser].slice(1) };
  if (dice[loser].length > 0) return rollAll({ ...s, dice }, loser, ctx);
  const heir = after(s.order, loser);
  const next: DiceState = { ...s, order: s.order.filter((p) => p !== loser), dice: without(dice, loser), out: [...s.out, loser] };
  return next.order.length === 1 ? { ...next, phase: 'over' } : rollAll(next, heir, ctx);
}
function drop(s: DiceState, who: PlayerId, ctx: Ctx): DiceState {
  if (!s.order.includes(who) || s.phase === 'over') return s;
  const heir = after(s.order, who);
  const next: DiceState = { ...s, order: s.order.filter((p) => p !== who), out: [...s.out, who] };
  if (next.order.length === 1) return { ...next, dice: without(s.dice, who), phase: 'over' };
  // The dice on the table stay up until the reveal is over.
  if (s.phase === 'reveal') return s.turn === who ? { ...next, turn: heir } : next;
  // The bid was made with dice that are now gone, so everyone rolls again.
  return rollAll({ ...next, dice: without(s.dice, who) }, s.turn === who ? heir : s.turn, ctx);
}

export const dice: PartyRules<DiceState, DiceMove, DiceView> = {
  min: 2,
  start: (players, ctx) => {
    // Fewer dice each at a big table, or a game would take all evening.
    const each = players.length <= 4 ? 5 : players.length <= 6 ? 4 : 3;
    const base: DiceState = {
      order: [...players], dice: Object.fromEntries(players.map((p) => [p, Array(each).fill(1) as number[]])),
      turn: players[0], bid: null, phase: 'bid', reveal: null, out: [], missed: {}, deadline: 0,
    };
    return rollAll(base, players[Math.floor(ctx.random() * players.length)], ctx);
  },
  move: (s, by, m, ctx) => {
    if (s.phase !== 'bid' || s.turn !== by) return null;
    const calm = { ...s, missed: { ...s.missed, [by]: 0 } };
    if (m.t === 'liar') return s.bid ? call(calm, by, ctx) : null;
    if (!Number.isInteger(m.n) || m.n < 1 || m.n > total(s) || !FACES.some((f) => f === m.face) || !raises(s.bid, m.n, m.face)) return null;
    return { ...calm, bid: { by, n: m.n, face: m.face }, turn: after(s.order, by), deadline: ctx.now + DICE_TURN_MS };
  },
  timeout: (s, ctx) => {
    if (s.phase === 'over') return s;
    if (s.phase === 'reveal') return settle(s, ctx);
    const who = s.turn;
    const missed = (s.missed[who] ?? 0) + 1;
    if (missed >= MAX_MISSED) return drop(s, who, ctx);
    const late = { ...s, missed: { ...s.missed, [who]: missed } };
    // Doubting is the only move that always exists after a bid.
    if (s.bid) return call(late, who, ctx);
    return { ...late, bid: { by: who, n: 1, face: 2 }, turn: after(s.order, who), deadline: ctx.now + DICE_TURN_MS };
  },
  leave: drop,
  view: (s, me) => ({
    order: s.order,
    counts: Object.fromEntries(s.order.map((p) => [p, s.dice[p].length])),
    total: total(s),
    turn: s.turn, bid: s.bid, phase: s.phase, reveal: s.reveal, out: s.out, deadline: s.deadline,
    mine: me !== null && s.order.includes(me) ? s.dice[me] : [],
    shown: s.phase === 'reveal' ? s.dice : null,
  }),
  status: (s) =>
    s.phase === 'over' ? { deadline: null, waitingFor: [], winners: [...s.order] } : { deadline: s.deadline, waitingFor: s.phase === 'bid' ? [s.turn] : [], winners: null },
};
