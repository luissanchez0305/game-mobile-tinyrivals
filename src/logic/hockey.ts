import type { Player } from './types';

/** Table is 1 wide and `h` tall. Player 0 defends the bottom, player 1 the top. */
export const PUCK_R = 0.055;
export const MALLET_R = 0.085;
export const GOAL_HALF = 0.23;
export const GOALS_TO_WIN = 5;
/** Radius of the rounded table corners. */
export const CORNER_R = 0.17;
const CORNER_SLOPE = 0.5;
const MAX_SPEED = 2.6;
const DRAG = 0.25;

export interface Body { x: number; y: number; vx: number; vy: number }
export interface Table {
  puck: Body;
  mallets: [Body, Body];
  /** Set on the frame a goal is scored. */
  goal: Player | null;
  /** Speed of the hardest contact this frame, for haptics and sparks. */
  hit: number;
}

export function resetTable(h: number, serveTo: Player | null): Table {
  'worklet';
  const y = serveTo === null ? h / 2 : serveTo === 0 ? h * 0.62 : h * 0.38;
  return {
    puck: { x: 0.5, y, vx: 0, vy: 0 },
    mallets: [
      { x: 0.5, y: h - 0.2, vx: 0, vy: 0 },
      { x: 0.5, y: 0.2, vx: 0, vy: 0 },
    ],
    goal: null,
    hit: 0,
  };
}

/** Keeps a mallet on its own half and inside the walls. */
export function clampMallet(p: Player, x: number, y: number, h: number): { x: number; y: number } {
  'worklet';
  const lo = p === 0 ? h / 2 + MALLET_R : MALLET_R;
  const hi = p === 0 ? h - MALLET_R : h / 2 - MALLET_R;
  return { x: Math.max(MALLET_R, Math.min(1 - MALLET_R, x)), y: Math.max(lo, Math.min(hi, y)) };
}

function advance(t: Table, targets: { x: number; y: number }[], h: number, dt: number): Table {
  'worklet';
  const mallets = t.mallets.map((m, i) => {
    const goal = clampMallet(i as Player, targets[i].x, targets[i].y, h);
    // Limit how far a mallet jumps per step so it cannot pass through the puck.
    const dx = goal.x - m.x;
    const dy = goal.y - m.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const k = d > 5 * dt ? (5 * dt) / d : 1;
    const x = m.x + dx * k;
    const y = m.y + dy * k;
    return { x, y, vx: (x - m.x) / dt, vy: (y - m.y) / dt };
  }) as [Body, Body];

  const drag = Math.max(0, 1 - DRAG * dt);
  let vx = t.puck.vx * drag;
  let vy = t.puck.vy * drag;
  let x = t.puck.x + vx * dt;
  let y = t.puck.y + vy * dt;
  let hit = 0;

  for (const m of mallets) {
    const dx = x - m.x;
    const dy = y - m.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const min = PUCK_R + MALLET_R;
    if (d < min) {
      const nx = d > 1e-6 ? dx / d : 0;
      const ny = d > 1e-6 ? dy / d : m.y > h / 2 ? -1 : 1;
      x = m.x + nx * min;
      y = m.y + ny * min;
      const rel = (vx - m.vx) * nx + (vy - m.vy) * ny;
      if (rel < 0) {
        vx -= 1.85 * rel * nx;
        vy -= 1.85 * rel * ny;
        hit = Math.max(hit, -rel);
      }
    }
  }

  const speed = Math.sqrt(vx * vx + vy * vy);
  if (speed > MAX_SPEED) {
    vx *= MAX_SPEED / speed;
    vy *= MAX_SPEED / speed;
  }

  if (x < PUCK_R) { x = PUCK_R; hit = Math.max(hit, Math.abs(vx)); vx = Math.abs(vx) * 0.92; }
  if (x > 1 - PUCK_R) { x = 1 - PUCK_R; hit = Math.max(hit, Math.abs(vx)); vx = -Math.abs(vx) * 0.92; }

  const inMouth = Math.abs(x - 0.5) < GOAL_HALF - PUCK_R * 0.5;
  let goal: Player | null = null;
  if (inMouth) {
    if (y < -PUCK_R) goal = 0;
    else if (y > h + PUCK_R) goal = 1;
  } else {
    if (y < PUCK_R) { y = PUCK_R; hit = Math.max(hit, Math.abs(vy)); vy = Math.abs(vy) * 0.92; }
    if (y > h - PUCK_R) { y = h - PUCK_R; hit = Math.max(hit, Math.abs(vy)); vy = -Math.abs(vy) * 0.92; }
  }

  // Rounded corners that slope gently inwards. In a square corner a puck can wedge where no mallet reaches it.
  const cx = x < CORNER_R ? CORNER_R : x > 1 - CORNER_R ? 1 - CORNER_R : x;
  const cy = y < CORNER_R ? CORNER_R : y > h - CORNER_R ? h - CORNER_R : y;
  if (cx !== x && cy !== y) {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    const nx = dx / d;
    const ny = dy / d;
    if (d > CORNER_R - PUCK_R) {
      x = cx + nx * (CORNER_R - PUCK_R);
      y = cy + ny * (CORNER_R - PUCK_R);
      const out = vx * nx + vy * ny;
      if (out > 0) {
        vx -= 1.92 * out * nx;
        vy -= 1.92 * out * ny;
        hit = Math.max(hit, out);
      }
    }
    vx -= nx * CORNER_SLOPE * dt;
    vy -= ny * CORNER_SLOPE * dt;
  }
  return { puck: { x, y, vx, vy }, mallets, goal, hit };
}

/** Runs in small fixed substeps so fast pucks do not tunnel through mallets. */
export function stepTable(t: Table, targets: { x: number; y: number }[], h: number, dt: number): Table {
  'worklet';
  const n = Math.max(1, Math.ceil(dt / 0.005));
  let s = t;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    s = advance(s, targets, h, dt / n);
    hit = Math.max(hit, s.hit);
    if (s.goal !== null) break;
  }
  return { puck: s.puck, mallets: s.mallets, goal: s.goal, hit };
}
