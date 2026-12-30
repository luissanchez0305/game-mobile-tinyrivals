import type { RoomState, RoomView } from '../logic/room';
import type { PlayerId } from '../logic/types';

export interface RoomPlayer {
  id: PlayerId;
  name: string;
  /** Index into PARTY_COLORS. */
  color: number;
  /** Heard from in the last 20 seconds. */
  online: boolean;
}
export interface Seat { code: string; token: string; id: PlayerId }
export interface InkRow { id: number; by: PlayerId; turn: number; d: unknown }
export type JoinError = 'no_room' | 'full' | 'busy';
interface Gone { gone: true }
export interface Polled {
  gone?: undefined;
  now: number;
  me: PlayerId;
  version: number;
  /** null when nothing changed, and in a new room. */
  view: RoomView | null;
  players: RoomPlayer[];
  ink: InkRow[];
}
export interface Read { gone?: undefined; now: number; me: PlayerId; version: number; state: RoomState | null; players: RoomPlayer[] }

/** The seven database functions in supabase/migrations. */
export interface PartyApi {
  create: (name: string) => Promise<Seat | { error: JoinError }>;
  join: (code: string, name: string, token: string | null) => Promise<Seat | { error: JoinError }>;
  poll: (code: string, token: string, version: number, ink: number) => Promise<Polled | Gone>;
  read: (code: string, token: string) => Promise<Read | Gone>;
  write: (code: string, token: string, version: number, state: RoomState, views: Record<string, RoomView>) => Promise<{ version?: number; conflict?: true; gone?: true }>;
  ink: (code: string, token: string, turn: number, data: unknown) => Promise<{ ok?: true; full?: true; gone?: true }>;
  leave: (code: string, token: string) => Promise<unknown>;
}

const TIMEOUT_MS = 8_000;

export function createApi({ url, key }: { url: string; key: string }): PartyApi {
  async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
        signal: abort.signal,
      });
      if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    create: (name) => call('party_create', { p_name: name }),
    join: (code, name, token) => call('party_join', { p_code: code, p_name: name, p_token: token }),
    poll: (code, token, version, ink) => call('party_poll', { p_code: code, p_token: token, p_version: version, p_ink: ink }),
    read: (code, token) => call('party_read', { p_code: code, p_token: token }),
    write: (code, token, version, state, views) => call('party_write', { p_code: code, p_token: token, p_version: version, p_state: state, p_views: views }),
    ink: (code, token, turn, data) => call('party_ink', { p_code: code, p_token: token, p_turn: turn, p_data: data }),
    leave: (code, token) => call('party_leave', { p_code: code, p_token: token }),
  };
}
