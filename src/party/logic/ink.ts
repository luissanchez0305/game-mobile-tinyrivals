/** Drawings use a square of 1000 by 1000, whatever the size of the phone. */
export const INK_SIZE = 1000;
export interface Stroke {
  /** Number of the stroke within its drawing. */
  s: number;
  /** Color and width. */
  c: string;
  w: number;
  /** x, y, x, y, ... */
  p: number[];
}
/** What travels: pieces of strokes, or a wish to take one back or to start again. */
export type InkOp = Stroke | { undo: number } | { clear: true };

/** Adds pieces to a drawing. A piece with a known number continues that stroke. */
export function applyInk(strokes: readonly Stroke[], ops: readonly InkOp[]): Stroke[] {
  let out = [...strokes];
  for (const op of ops) {
    if ('clear' in op) out = [];
    else if ('undo' in op) out = out.filter((x) => x.s !== op.undo);
    else {
      const i = out.findIndex((x) => x.s === op.s);
      if (i < 0) out.push(op);
      else out[i] = { ...out[i], p: [...out[i].p, ...op.p] };
    }
  }
  return out;
}

const COLOR = /^#[0-9A-F]{6}$/i;
const inside = (v: unknown) => typeof v === 'number' && v >= 0 && v <= INK_SIZE;
/** Strokes come from another phone, so anything that does not look like one is left out. */
export function readInk(data: unknown): InkOp[] {
  if (!Array.isArray(data)) return [];
  return data.filter((op): op is InkOp => {
    if (typeof op !== 'object' || op === null) return false;
    if ('clear' in op || 'undo' in op) return true;
    const { s, c, w, p } = op as Partial<Stroke>;
    return typeof s === 'number' && typeof c === 'string' && COLOR.test(c) && typeof w === 'number' && Array.isArray(p) && p.length % 2 === 0 && p.every(inside);
  });
}

/** An SVG path with rounded corners. A single point becomes a dot. */
export function strokePath(p: readonly number[]): string {
  if (p.length < 2) return '';
  let d = `M${p[0]} ${p[1]}`;
  if (p.length === 2) return `${d}l0.1 0`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return `${d}L${p[p.length - 2]} ${p[p.length - 1]}`;
}
