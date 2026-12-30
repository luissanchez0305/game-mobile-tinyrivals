/** A seat in the room. Never reused, so a newcomer cannot inherit the hand of someone who left. */
export type PlayerId = number;

export interface Ctx {
  /** Server time in milliseconds, so every phone agrees on when a turn ends. */
  now: number;
  random: () => number;
}

export interface Status {
  /** When the game moves on by itself. Any phone may then run `timeout`. */
  deadline: number | null;
  /** Who the game is waiting for. Phones poll faster while that is somebody else. */
  waitingFor: PlayerId[];
  /** Set once, when the game is over. */
  winners: PlayerId[] | null;
}

/**
 * One group game as pure functions. States and moves are plain JSON, because they travel through the database.
 * S is the whole game, V is the part one player may see, M is a move.
 */
export interface PartyRules<S, M, V> {
  /** Fewest players. Every game takes up to MAX_PLAYERS. */
  min: number;
  /** `used` lists questions or words the room has already seen. */
  start: (players: readonly PlayerId[], ctx: Ctx, used: readonly number[]) => S;
  /** Returns null when the move is not allowed, for example because the turn has just ended. */
  move: (s: S, by: PlayerId, m: M, ctx: Ctx) => S | null;
  /** The deadline has passed: play on without the missing players. */
  timeout: (s: S, ctx: Ctx) => S;
  leave: (s: S, who: PlayerId, ctx: Ctx) => S;
  /** Must not contain anything `me` should not know. `me` is null for people who only watch. */
  view: (s: S, me: PlayerId | null) => V;
  status: (s: S) => Status;
  /** Questions or words this game has shown, so that the next game picks others. */
  used?: (s: S) => number[];
}

export const MAX_PLAYERS = 8;
/** Missing this many turns in a row counts as having left. */
export const MAX_MISSED = 2;

/** The highest score wins, ties included. Nobody wins a game in which nobody scored. */
export function leaders(scores: Record<PlayerId, number>): PlayerId[] {
  const best = Math.max(0, ...Object.values(scores));
  return best === 0 ? [] : Object.keys(scores).map(Number).filter((p) => scores[p] === best);
}

/** Picks `count` different numbers below `size`, avoiding `used` for as long as there are others left. */
export function pickFresh(size: number, count: number, used: readonly number[], random: () => number): number[] {
  const all = Array.from({ length: size }, (_, i) => i);
  const seen = new Set(used);
  const order = (list: number[]) => list.map((v) => ({ v, k: random() })).sort((a, b) => a.k - b.k).map((x) => x.v);
  return [...order(all.filter((i) => !seen.has(i))), ...order(all.filter((i) => seen.has(i)))].slice(0, count);
}

export const without = <T>(map: Record<PlayerId, T>, who: PlayerId): Record<PlayerId, T> =>
  Object.fromEntries(Object.entries(map).filter(([k]) => Number(k) !== who));
