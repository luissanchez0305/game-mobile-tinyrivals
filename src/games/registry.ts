import { airHockey } from './AirHockey';
import { carRace } from './CarRace';
import { dotsAndBoxes } from './DotsAndBoxes';
import { dropFour } from './DropFour';
import { memory } from './Memory';
import { orbit } from './orbit';
import { quickDraw } from './QuickDraw';
import { reversi } from './Reversi';
import { ticTacToe } from './TicTacToe';
import { tugOfWar } from './TugOfWar';
import type { GameDef } from './types';

/** Menu order. To add a game, write a GameDef and list it here. The first one is the featured tile. */
export const GAMES: readonly GameDef[] = [orbit, carRace, ticTacToe, dropFour, airHockey, dotsAndBoxes, reversi, memory, tugOfWar, quickDraw];
export const findGame = (id: string | undefined) => GAMES.find((g) => g.id === id);
