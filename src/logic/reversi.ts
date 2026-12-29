import { other, type Player, type Winner } from './types';
import type { Cells } from './lines';

export const REVERSI_SIZE = 6;
const N = REVERSI_SIZE;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function startReversi(): Cells {
  const b = Array<Player | null>(N * N).fill(null);
  const m = N / 2;
  b[(m - 1) * N + m - 1] = 1;
  b[m * N + m] = 1;
  b[(m - 1) * N + m] = 0;
  b[m * N + m - 1] = 0;
  return b;
}

/** Discs flipped by playing at `cell`; empty means the move is illegal. */
export function flips(b: Cells, cell: number, p: Player): number[] {
  if (b[cell] !== null) return [];
  const r0 = Math.floor(cell / N);
  const c0 = cell % N;
  const out: number[] = [];
  for (const [dr, dc] of DIRS) {
    const run: number[] = [];
    let r = r0 + dr;
    let c = c0 + dc;
    while (r >= 0 && r < N && c >= 0 && c < N && b[r * N + c] === other(p)) {
      run.push(r * N + c);
      r += dr;
      c += dc;
    }
    if (run.length && r >= 0 && r < N && c >= 0 && c < N && b[r * N + c] === p) out.push(...run);
  }
  return out;
}

export const legalMoves = (b: Cells, p: Player): number[] =>
  b.map((_, i) => i).filter((i) => flips(b, i, p).length > 0);

export function playReversi(b: Cells, cell: number, p: Player): Cells {
  const f = flips(b, cell, p);
  if (!f.length) return b;
  const next = [...b];
  next[cell] = p;
  for (const i of f) next[i] = p;
  return next;
}

export const count = (b: Cells, p: Player) => b.filter((c) => c === p).length;

/** Who moves next; null when neither player can. */
export function nextReversi(b: Cells, justPlayed: Player): Player | null {
  if (legalMoves(b, other(justPlayed)).length) return other(justPlayed);
  if (legalMoves(b, justPlayed).length) return justPlayed;
  return null;
}

export function reversiWinner(b: Cells): Winner {
  const d = count(b, 0) - count(b, 1);
  return d === 0 ? 'draw' : d > 0 ? 0 : 1;
}
