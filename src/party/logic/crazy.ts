import { shuffle } from '../../logic/shuffle';
import { MAX_MISSED, without, type Ctx, type PartyRules, type PlayerId } from './types';

/** 0 to 51 is one deck. Larger tables use two, and the second starts at 52. */
export type Card = number;
export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export const suitOf = (c: Card) => Math.floor((c % 52) / 13);
export const rankOf = (c: Card) => c % 13;
const ACE = 0;
const TWO = 1;
const EIGHT = 7;
const QUEEN = 11;
export const isWild = (c: Card) => rankOf(c) === EIGHT;

export const CRAZY_TURN_MS = 40_000;

export interface CrazyLog {
  who: PlayerId;
  what: 'play' | 'draw' | 'pass' | 'late' | 'left';
  card?: Card;
  /** Chosen suit after an eight. */
  suit?: number;
  /** Who a two or a queen hit. */
  hit?: PlayerId;
}
export interface CrazyState {
  order: PlayerId[];
  hands: Record<PlayerId, Card[]>;
  deck: Card[];
  /** Last one is on top. */
  pile: Card[];
  suit: number;
  turn: PlayerId;
  dir: 1 | -1;
  /** The player to move has drawn, so they may now pass. */
  drawn: boolean;
  missed: Record<PlayerId, number>;
  log: CrazyLog[];
  deadline: number;
  winner: PlayerId | null;
}
export type CrazyMove = { t: 'play'; card: Card; suit?: number } | { t: 'draw' } | { t: 'pass' };
export interface CrazyView {
  order: PlayerId[];
  counts: Record<PlayerId, number>;
  deckCount: number;
  top: Card;
  suit: number;
  turn: PlayerId;
  dir: 1 | -1;
  drawn: boolean;
  log: CrazyLog[];
  deadline: number;
  winner: PlayerId | null;
  hand: Card[];
}

export const canPlay = (card: Card, top: Card, suit: number) => isWild(card) || suitOf(card) === suit || rankOf(card) === rankOf(top);

const sorted = (hand: Card[]) => [...hand].sort((a, b) => (a % 52) - (b % 52));
const seatAfter = (s: CrazyState, from: PlayerId, steps = 1) => {
  const n = s.order.length;
  return s.order[(((s.order.indexOf(from) + s.dir * steps) % n) + n) % n];
};
const note = (s: CrazyState, entry: CrazyLog): CrazyState => ({ ...s, log: [...s.log, entry].slice(-5) });
const passTo = (s: CrazyState, turn: PlayerId, now: number): CrazyState => ({ ...s, turn, drawn: false, deadline: now + CRAZY_TURN_MS });

/** Deals from the deck, turning the played cards over when it runs out. */
function give(s: CrazyState, to: PlayerId, count: number, ctx: Ctx): CrazyState {
  let { deck, pile } = s;
  const got: Card[] = [];
  while (got.length < count) {
    if (deck.length === 0) {
      if (pile.length <= 1) break;
      deck = shuffle(pile.slice(0, -1), ctx.random);
      pile = pile.slice(-1);
    }
    got.push(deck[0]);
    deck = deck.slice(1);
  }
  return { ...s, deck, pile, hands: { ...s.hands, [to]: sorted([...s.hands[to], ...got]) } };
}

function play(s: CrazyState, by: PlayerId, card: Card, wish: number | undefined, ctx: Ctx): CrazyState | null {
  if (!s.hands[by].includes(card) || !canPlay(card, s.pile[s.pile.length - 1], s.suit)) return null;
  if (isWild(card) && (wish === undefined || !SUITS[wish])) return null;
  const suit = isWild(card) ? wish! : suitOf(card);
  let next: CrazyState = { ...s, suit, pile: [...s.pile, card], hands: { ...s.hands, [by]: s.hands[by].filter((c) => c !== card) }, missed: { ...s.missed, [by]: 0 } };
  const entry: CrazyLog = { who: by, what: 'play', card, ...(isWild(card) ? { suit } : null) };
  if (next.hands[by].length === 0) return { ...note(next, entry), winner: by };
  const rank = rankOf(card);
  if (rank === ACE) next = { ...next, dir: next.dir === 1 ? -1 : 1 };
  const after = seatAfter(next, by);
  if (rank === TWO) next = give(next, after, 2, ctx);
  // With two players, turning around means the same player goes again.
  const jumps = rank === TWO || rank === QUEEN || (rank === ACE && next.order.length === 2);
  return passTo(note(next, rank === TWO || rank === QUEEN ? { ...entry, hit: after } : entry), jumps ? seatAfter(next, by, 2) : after, ctx.now);
}

function drop(s: CrazyState, who: PlayerId, ctx: Ctx): CrazyState {
  if (!s.order.includes(who) || s.winner !== null) return s;
  const heir = seatAfter(s, who);
  const next: CrazyState = { ...note(s, { who, what: 'left' }), order: s.order.filter((p) => p !== who), hands: without(s.hands, who), missed: without(s.missed, who), deck: [...s.deck, ...s.hands[who]] };
  if (next.order.length === 1) return { ...next, winner: next.order[0], turn: next.order[0] };
  return s.turn === who ? passTo(next, heir, ctx.now) : next;
}

export const crazy: PartyRules<CrazyState, CrazyMove, CrazyView> = {
  min: 2,
  start: (players, ctx) => {
    const size = players.length > 5 ? 104 : 52;
    let deck = shuffle(Array.from({ length: size }, (_, i) => i), ctx.random);
    const each = players.length === 2 ? 7 : 5;
    const hands: Record<PlayerId, Card[]> = {};
    for (const p of players) {
      hands[p] = sorted(deck.slice(0, each));
      deck = deck.slice(each);
    }
    // Start on a plain card, so nobody is hit by a card that nobody played.
    const first = deck.find((c) => ![ACE, TWO, EIGHT, QUEEN].includes(rankOf(c)))!;
    const order = shuffle(players, ctx.random);
    return {
      order, hands, deck: deck.filter((c) => c !== first), pile: [first], suit: suitOf(first), turn: order[0], dir: 1, drawn: false,
      missed: {}, log: [], deadline: ctx.now + CRAZY_TURN_MS, winner: null,
    };
  },
  move: (s, by, m, ctx) => {
    if (s.winner !== null || s.turn !== by) return null;
    if (m.t === 'play') return play(s, by, m.card, m.suit, ctx);
    if (m.t === 'pass') return s.drawn ? passTo(note({ ...s, missed: { ...s.missed, [by]: 0 } }, { who: by, what: 'pass' }), seatAfter(s, by), ctx.now) : null;
    if (s.drawn) return null;
    const got = note({ ...give(s, by, 1, ctx), drawn: true, missed: { ...s.missed, [by]: 0 } }, { who: by, what: 'draw' });
    // Nothing to decide when the new card does not help either.
    const stuck = !got.hands[by].some((c) => canPlay(c, got.pile[got.pile.length - 1], got.suit));
    return stuck ? passTo(got, seatAfter(got, by), ctx.now) : got;
  },
  timeout: (s, ctx) => {
    const who = s.turn;
    const missed = (s.missed[who] ?? 0) + 1;
    if (missed >= MAX_MISSED) return drop(s, who, ctx);
    const given = s.drawn ? s : give(s, who, 1, ctx);
    return passTo(note({ ...given, missed: { ...s.missed, [who]: missed } }, { who, what: 'late' }), seatAfter(s, who), ctx.now);
  },
  leave: drop,
  view: (s, me) => ({
    order: s.order,
    counts: Object.fromEntries(s.order.map((p) => [p, s.hands[p].length])),
    deckCount: s.deck.length,
    top: s.pile[s.pile.length - 1],
    suit: s.suit, turn: s.turn, dir: s.dir, drawn: s.drawn, log: s.log, deadline: s.deadline, winner: s.winner,
    hand: me === null ? [] : (s.hands[me] ?? []),
  }),
  status: (s) => (s.winner === null ? { deadline: s.deadline, waitingFor: [s.turn], winners: null } : { deadline: null, waitingFor: [], winners: [s.winner] }),
};
