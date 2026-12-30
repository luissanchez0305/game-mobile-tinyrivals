import type { ComponentType } from 'react';
import type { GameDef } from '../../games/types';
import type { PartyGameId } from '../logic/room';
import type { PlayerId } from '../logic/types';
import type { InkRow } from '../net/api';
import type { ActResult } from '../net/RoomClient';
import type { Who } from '../ui/bits';

export interface PartyGameProps<V, M> {
  view: V;
  me: PlayerId;
  who: Who;
  /** Saves a move in the database. Resolves once it is stored or refused. */
  send: (move: M) => Promise<ActResult>;
  busy: boolean;
  /** Server time. */
  now: () => number;
  /** Strokes of this game's drawing, for the turn numbered `t`. */
  ink: (t: number) => InkRow[];
  sendInk: (t: number, data: unknown) => Promise<boolean>;
}

/** The looks of a group game. Its rules are in ../logic. */
export interface PartyGameDef<V, M> extends Pick<GameDef, 'title' | 'tagline' | 'rules' | 'color' | 'edge' | 'stage' | 'onStage' | 'Art'> {
  id: PartyGameId;
  /** Name of the player's own tab. */
  mine: string;
  players: (view: V) => PlayerId[];
  /** What the clock counts down to, or null while there is no hurry. */
  clock: (view: V) => { ends: number; total: number } | null;
  /** The table, the same on every phone. */
  Group: ComponentType<PartyGameProps<V, M>>;
  /** What only this player sees and does. */
  Mine: ComponentType<PartyGameProps<V, M>>;
}
