import type { Player } from './types';

export type Cells = readonly (Player | null)[];

/** First run of `need` equal pieces in a rows x cols grid, or null. */
export function findRun(cells: Cells, rows: number, cols: number, need: number): { player: Player; cells: number[] } | null {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const player = cells[r * cols + c];
      if (player === null) continue;
      for (const [dr, dc] of dirs) {
        const run: number[] = [];
        for (let k = 0; k < need; k++) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols || cells[rr * cols + cc] !== player) break;
          run.push(rr * cols + cc);
        }
        if (run.length === need) return { player, cells: run };
      }
    }
  }
  return null;
}

/** Lowest empty row in a column, or -1 when the column is full. */
export function dropRow(cells: Cells, rows: number, cols: number, col: number): number {
  for (let r = rows - 1; r >= 0; r--) if (cells[r * cols + col] === null) return r;
  return -1;
}
