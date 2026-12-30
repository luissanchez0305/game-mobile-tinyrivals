import type { PartyGameId } from '../logic/room';
import { crazyGame } from './Crazy';
import { diceGame } from './Dice';
import { sketchGame } from './Sketch';
import { spyGame } from './Spy';
import { triviaGame } from './Trivia';
import type { PartyGameDef } from './types';

// Each game only ever gets the views made by its own rules, which the id ties together.
type AnyPartyGame = PartyGameDef<any, any>;

/** Menu order. To add a game, write its rules in ../logic, list them in RULES, and add its looks here. */
export const PARTY_GAMES: readonly AnyPartyGame[] = [crazyGame, triviaGame, sketchGame, diceGame, spyGame];
export const partyGame = (id: PartyGameId): AnyPartyGame => PARTY_GAMES.find((g) => g.id === id)!;
export const isPartyGame = (id: string | undefined): id is PartyGameId => PARTY_GAMES.some((g) => g.id === id);
