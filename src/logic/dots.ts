import { other, type Player, type Winner } from './types';

/** Boxes per side. Dots per side is one more. */
export const DOTS = 4;

/**
 * Edges are numbered horizontals first: h(r, c) = r * DOTS + c for r in 0..DOTS,
 * then verticals: v(r, c) = H + r * (DOTS + 1) + c for c in 0..DOTS.
 */
export const H_COUNT = (DOTS + 1) * DOTS;
export const EDGE_COUNT = H_COUNT * 2;
export const hEdge = (r: number, c: number) => r * DOTS + c;
export const vEdge = (r: number, c: number) => H_COUNT + r * (DOTS + 1) + c;

export interface DotsState {
  edges: readonly (Player | null)[];
  boxes: readonly (Player | null)[];
  turn: Player;
}

export const startDots = (turn: Player): DotsState => ({
  edges: Array(EDGE_COUNT).fill(null),
  boxes: Array(DOTS * DOTS).fill(null),
  turn,
});

const sides = (box: number) => {
  const r = Math.floor(box / DOTS);
  const c = box % DOTS;
  return [hEdge(r, c), hEdge(r + 1, c), vEdge(r, c), vEdge(r, c + 1)];
};

/** Draws an edge. Closing a box keeps the turn. */
export function drawEdge(s: DotsState, edge: number): DotsState {
  if (s.edges[edge] !== null) return s;
  const edges = [...s.edges];
  edges[edge] = s.turn;
  let closed = false;
  const boxes = s.boxes.map((owner, box) => {
    if (owner === null && sides(box).every((e) => edges[e] !== null)) {
      closed = true;
      return s.turn;
    }
    return owner;
  });
  return { edges, boxes, turn: closed ? s.turn : other(s.turn) };
}

export function dotsWinner(s: DotsState): Winner | null {
  if (s.boxes.some((b) => b === null)) return null;
  const d = s.boxes.filter((b) => b === 0).length - s.boxes.filter((b) => b === 1).length;
  return d === 0 ? 'draw' : d > 0 ? 0 : 1;
}
