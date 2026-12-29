import { other, type Player, type Winner } from './types';

/** 4x4 board, indexed row * 4 + col. */
export type OrbitBoard = readonly (Player | null)[];

export const ORBIT_SIZE = 4;
/** After the board fills up with no line, the rings keep turning this many times before a draw. */
export const MAX_FINAL_SPINS = 5;

const at = (r: number, c: number) => r * ORBIT_SIZE + c;

/** Cells in the order a marble visits them: counterclockwise as seen on screen. */
export const OUTER_RING: readonly number[] = [
  at(0, 3), at(0, 2), at(0, 1), at(0, 0),
  at(1, 0), at(2, 0), at(3, 0),
  at(3, 1), at(3, 2), at(3, 3),
  at(2, 3), at(1, 3),
];
export const INNER_RING: readonly number[] = [at(1, 2), at(1, 1), at(2, 1), at(2, 2)];
export const RINGS = [OUTER_RING, INNER_RING] as const;

export const emptyOrbit = (): OrbitBoard => Array<Player | null>(16).fill(null);

export function ringOf(cell: number): { ring: 0 | 1; index: number } {
  const outer = OUTER_RING.indexOf(cell);
  return outer >= 0 ? { ring: 0, index: outer } : { ring: 1, index: INNER_RING.indexOf(cell) };
}

export function rotate(board: OrbitBoard): OrbitBoard {
  const next = [...board];
  for (const ring of RINGS) {
    ring.forEach((cell, i) => {
      next[ring[(i + 1) % ring.length]] = board[cell];
    });
  }
  return next;
}

export const ORBIT_LINES: readonly (readonly number[])[] = [
  ...[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => at(r, c))),
  ...[0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => at(r, c))),
  [0, 1, 2, 3].map((i) => at(i, i)),
  [0, 1, 2, 3].map((i) => at(i, 3 - i)),
];

export function winningLines(board: OrbitBoard, player: Player): (readonly number[])[] {
  return ORBIT_LINES.filter((line) => line.every((cell) => board[cell] === player));
}

export interface OrbitResult {
  winner: Winner | null;
  lines: (readonly number[])[];
}

/** Lines only count once the rings have come to rest. Both players lining up at once is a draw. */
export function judge(board: OrbitBoard): OrbitResult {
  const a = winningLines(board, 0);
  const b = winningLines(board, 1);
  if (a.length && b.length) return { winner: 'draw', lines: [...a, ...b] };
  if (a.length) return { winner: 0, lines: a };
  if (b.length) return { winner: 1, lines: b };
  return { winner: null, lines: [] };
}

export const isFull = (board: OrbitBoard) => board.every((c) => c !== null);
export { other };
