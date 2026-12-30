import type { RoomPlayer } from '../net/api';
import type { RoomView } from './room';
import type { PlayerId } from './types';

/** The longest-standing player who is still around runs the room, so it never gets stuck when somebody goes home. */
export const hostOf = (players: readonly RoomPlayer[]): PlayerId | null => (players.find((p) => p.online) ?? players[0])?.id ?? null;

/**
 * How long to wait before asking the database again. Quick while somebody else is about to move,
 * slow while nothing can happen without this phone, and slower each time the connection fails.
 */
export function pollDelay(room: RoomView | null, me: PlayerId, now: number, failures: number): number {
  if (failures > 0) return Math.min(8_000, 1_000 * 2 ** (failures - 1));
  if (!room?.game || room.game.status.winners) return 2_000;
  const { waitingFor, deadline } = room.game.status;
  if (waitingFor.length === 0) return Math.min(3_000, Math.max(700, (deadline ?? now) - now + 400));
  // While somebody draws, there are new strokes all the time.
  if (room.game.id === 'sketch' && !waitingFor.includes(me)) return 1_000;
  if (room.game.id === 'sketch') return 800;
  return waitingFor.length === 1 && waitingFor[0] === me ? 3_500 : 1_000;
}
