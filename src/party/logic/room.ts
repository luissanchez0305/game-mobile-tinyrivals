import { crazy } from './crazy';
import { dice } from './dice';
import { sketch } from './sketch';
import { spy } from './spy';
import { trivia } from './trivia';
import type { Ctx, PartyRules, PlayerId, Status } from './types';

export type PartyGameId = 'crazy' | 'trivia' | 'dice' | 'spy' | 'sketch';
// The room only passes states and moves along. Each game's own file checks them.
export const RULES: Record<PartyGameId, PartyRules<any, any, any>> = { crazy, trivia, dice, spy, sketch };

export interface RoomState {
  /** Game chosen in the lobby. */
  pick: PartyGameId;
  /** Counts the games played in this room. */
  no: number;
  game: { id: PartyGameId; state: unknown } | null;
  /** Games won in this room. */
  crowns: Record<PlayerId, number>;
  used: Partial<Record<PartyGameId, number[]>>;
}
export interface RoomView {
  pick: PartyGameId;
  no: number;
  crowns: Record<PlayerId, number>;
  game: { id: PartyGameId; status: Status; view: unknown } | null;
}
export type RoomAction =
  | { t: 'pick'; game: PartyGameId }
  | { t: 'start'; game: PartyGameId; players: PlayerId[] }
  /** `no` is the game the player was looking at, so a late tap cannot land in the next one. */
  | { t: 'move'; no: number; move: unknown }
  | { t: 'timeout'; no: number }
  | { t: 'leave' }
  | { t: 'lobby' };

export const EMPTY_ROOM: RoomState = { pick: 'crazy', no: 0, game: null, crowns: {}, used: {} };
export const isOver = (view: RoomView | null) => !!view?.game && view.game.status.winners !== null;

/** Remembers enough to avoid repeats, without growing for ever. */
const remember = (old: number[] = [], fresh: number[] = []) => [...old, ...fresh].slice(-80);

/** The next state of the room, or null when the action does not apply (any more). */
export function reduceRoom(room: RoomState, action: RoomAction, by: PlayerId, ctx: Ctx): RoomState | null {
  const { game } = room;
  const running = game !== null && RULES[game.id].status(game.state).winners === null;
  const play = (state: unknown): RoomState | null => {
    if (state === null || state === game!.state) return null;
    const winners = RULES[game!.id].status(state).winners;
    const crowns = winners ? { ...room.crowns, ...Object.fromEntries(winners.map((p) => [p, (room.crowns[p] ?? 0) + 1])) } : room.crowns;
    return { ...room, crowns, game: { id: game!.id, state } };
  };
  switch (action.t) {
    case 'pick':
      return running || room.pick === action.game ? null : { ...room, pick: action.game };
    case 'start': {
      const rules = RULES[action.game];
      if (running || action.players.length < rules.min) return null;
      const state = rules.start(action.players, ctx, room.used[action.game] ?? []);
      const used = rules.used ? { ...room.used, [action.game]: remember(room.used[action.game], rules.used(state)) } : room.used;
      return { ...room, pick: action.game, no: room.no + 1, used, game: { id: action.game, state } };
    }
    case 'move':
      return running && action.no === room.no ? play(RULES[game.id].move(game.state, by, action.move, ctx)) : null;
    case 'timeout': {
      if (!running || action.no !== room.no) return null;
      const { deadline } = RULES[game.id].status(game.state);
      // Several phones report the same timeout. Only the first one finds the deadline still in the past.
      return deadline !== null && ctx.now >= deadline ? play(RULES[game.id].timeout(game.state, ctx)) : null;
    }
    case 'leave':
      return running ? play(RULES[game.id].leave(game.state, by, ctx)) : null;
    case 'lobby':
      return game ? { ...room, game: null } : null;
  }
}

export function viewRoom(room: RoomState, me: PlayerId | null): RoomView {
  const { pick, no, crowns, game } = room;
  return { pick, no, crowns, game: game && { id: game.id, status: RULES[game.id].status(game.state), view: RULES[game.id].view(game.state, me) } };
}

/** One view per player, plus "watch" for people who join while a game is on. */
export function viewsFor(room: RoomState, players: readonly PlayerId[]): Record<string, RoomView> {
  return { ...Object.fromEntries(players.map((p) => [p, viewRoom(room, p)])), watch: viewRoom(room, null) };
}
