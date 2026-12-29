/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INNER_RING, OUTER_RING, emptyOrbit, judge, rotate, type OrbitBoard } from '../src/logic/orbit';
import { dropRow, findRun } from '../src/logic/lines';
import { count, legalMoves, nextReversi, playReversi, startReversi } from '../src/logic/reversi';
import { DOTS, EDGE_COUNT, dotsWinner, drawEdge, hEdge, startDots, vEdge } from '../src/logic/dots';
import { LANES, makeCourse, startRace, stepRace } from '../src/logic/race';
import { MALLET_R, PUCK_R, resetTable, stepTable } from '../src/logic/hockey';
import { shuffle } from '../src/logic/shuffle';
import { createAdPause } from '../src/monetization/adPause';
import { shouldShowAd, unlocksAdFree } from '../src/monetization/policy';
import type { Player } from '../src/logic/types';

const put = (cells: Record<number, Player>): OrbitBoard => emptyOrbit().map((_, i) => cells[i] ?? null);
const rng = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test('orbit: the rings cover all 16 cells once, each step to a neighbour', () => {
  assert.equal(new Set([...OUTER_RING, ...INNER_RING]).size, 16);
  for (const ring of [OUTER_RING, INNER_RING])
    ring.forEach((cell, i) => {
      const n = ring[(i + 1) % ring.length];
      const d = Math.abs((cell >> 2) - (n >> 2)) + Math.abs((cell % 4) - (n % 4));
      assert.equal(d, 1);
    });
});
test('orbit: rolls one step counterclockwise, as in the video', () => {
  // Inner top-left goes to inner bottom-left; top-right corner goes left; top-left corner goes down.
  const b = rotate(put({ 5: 0, 3: 1, 0: 0 }));
  assert.equal(b[9], 0);
  assert.equal(b[2], 1);
  assert.equal(b[4], 0);
  assert.equal(b.filter((c) => c !== null).length, 3);
});
test('orbit: twelve rolls bring every marble home', () => {
  let b = put({ 0: 0, 5: 1, 7: 0, 10: 1 });
  const start = b;
  for (let i = 0; i < 12; i++) b = rotate(b);
  assert.deepEqual(b, start);
});
test('orbit: judges rows, diagonals and a double line', () => {
  assert.equal(judge(put({ 0: 0, 5: 0, 10: 0, 15: 0 })).winner, 0);
  assert.equal(judge(put({ 4: 1, 5: 1, 6: 1, 7: 1 })).winner, 1);
  assert.equal(judge(put({ 0: 0, 1: 0, 2: 0, 3: 0, 4: 1, 5: 1, 6: 1, 7: 1 })).winner, 'draw');
  assert.equal(judge(put({ 0: 0, 1: 0, 2: 0, 3: 1 })).winner, null);
});
test('lines: finds runs in every direction and does not wrap', () => {
  const g = (cells: number[]) => Array.from({ length: 42 }, (_, i) => (cells.includes(i) ? (0 as Player) : null));
  assert.ok(findRun(g([0, 1, 2, 3]), 6, 7, 4));
  assert.ok(findRun(g([3, 9, 15, 21]), 6, 7, 4));
  assert.ok(findRun(g([0, 8, 16, 24]), 6, 7, 4));
  assert.equal(findRun(g([5, 6, 7, 8]), 6, 7, 4), null);
  assert.equal(dropRow(g([35]), 6, 7, 0), 4);
});
test('reversi: opening has four moves; random games always finish with a full account', () => {
  assert.equal(legalMoves(startReversi(), 0).length, 4);
  for (let g = 0; g < 200; g++) {
    const r = rng(g + 1);
    let b = startReversi();
    let p: Player | null = 0;
    let n = 0;
    while (p !== null) {
      const m = legalMoves(b, p);
      b = playReversi(b, m[Math.floor(r() * m.length)], p);
      p = nextReversi(b, p);
      assert.ok(++n <= 32);
    }
    assert.equal(count(b, 0) + count(b, 1), 4 + n);
  }
});
test('dots: closing a box keeps the turn, and the last edge ends the game', () => {
  let s = startDots(0);
  for (const e of [hEdge(0, 0), hEdge(1, 0), vEdge(0, 0)]) s = drawEdge(s, e);
  assert.equal(s.turn, 1);
  s = drawEdge(s, vEdge(0, 1));
  assert.equal(s.boxes[0], 1);
  assert.equal(s.turn, 1);
  for (let e = 0; e < EDGE_COUNT; e++) s = drawEdge(s, e);
  assert.notEqual(dotsWinner(s), null);
  assert.equal(s.boxes.length, DOTS * DOTS);
});
test('race: every row of the course leaves a lane open', () => {
  for (let g = 0; g < 100; g++) {
    const rows = new Map<number, number>();
    for (const i of makeCourse(rng(g + 3))) {
      assert.ok(i.lane >= 0 && i.lane < LANES);
      if (i.kind === 'cone') rows.set(i.at, (rows.get(i.at) ?? 0) + 1);
    }
    for (const n of rows.values()) assert.ok(n < LANES);
  }
});
test('race: a car that dodges beats a car that never steers', () => {
  const course = makeCourse(rng(42));
  let race = startRace();
  let lane = 1;
  let t = 0;
  while (race.winner === null) {
    const c = race.cars[0];
    const row = course.filter((i) => i.at > c.distance && i.kind === 'cone');
    const near = row.filter((i) => i.at === row[0]?.at);
    if (near.length && near[0].at - c.distance < 3.5) {
      const open = [0, 1, 2].filter((l) => !near.some((n) => n.lane === l));
      const goal = open.sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0];
      lane = goal;
    }
    race = stepRace(race, course, [lane, 1], 1 / 60);
    assert.ok((t += 1 / 60) < 90);
  }
  assert.equal(race.winner, 0);
  console.log(`  clean race time ${t.toFixed(1)}s`);
});
test('hockey: puck stays in bounds until a goal, and mallets push it', () => {
  const h = 1.7;
  const r = rng(5);
  let t = resetTable(h, null);
  let goals = 0;
  for (let i = 0; i < 60_000; i++) {
    // Each side alternates between lining up behind the puck and striking, with sloppy aim.
    const swing = i % 60 < 30 ? 0.3 : 0;
    const play = (side: number) => ({ x: t.puck.x + (r() - 0.5) * 0.25, y: t.puck.y + side * swing });
    t = stepTable(t, [play(1), i % 400 < 200 ? play(-1) : { x: 0.1, y: 0.1 }], h, 1 / 60);
    assert.ok(Number.isFinite(t.puck.x) && t.puck.x >= PUCK_R - 1e-9 && t.puck.x <= 1 - PUCK_R + 1e-9);
    assert.ok(t.mallets[0].y >= h / 2 + MALLET_R - 1e-9 || i < 2);
    if (t.goal !== null) {
      goals++;
      t = resetTable(h, t.goal === 0 ? 1 : 0);
    }
  }
  assert.ok(goals > 5, `${goals} goals`);
});
test('hockey: a puck never stays stuck in a corner', () => {
  const h = 1.95;
  for (const x of [PUCK_R, 1 - PUCK_R])
    for (const y of [PUCK_R, h - PUCK_R]) {
      let t = { ...resetTable(h, null), puck: { x, y, vx: 0, vy: 0 } };
      for (let i = 0; i < 180; i++) t = stepTable(t, [{ x: 0.5, y: h - 0.2 }, { x: 0.5, y: 0.2 }], h, 1 / 60);
      assert.ok(Math.min(t.puck.x, 1 - t.puck.x) > 0.2 || Math.min(t.puck.y, h - t.puck.y) > 0.2, JSON.stringify(t.puck));
    }
});
test('shuffle keeps every item', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5]).sort(), [1, 2, 3, 4, 5]);
});
test('ads: shown every third round, spaced out, never after purchase', () => {
  const s = { adFree: false, roundsSinceAd: 3, lastAdAt: 0, now: 100_000 };
  assert.equal(shouldShowAd(s), true);
  assert.equal(shouldShowAd({ ...s, adFree: true }), false);
  assert.equal(shouldShowAd({ ...s, roundsSinceAd: 2 }), false);
  assert.equal(shouldShowAd({ ...s, lastAdAt: 50_000 }), false);
});
test('ads: the game waits for the ad to close, and goes on once if it never opens', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let runs = 0;
  const pause = createAdPause(3000);
  const next = () => void runs++;
  pause.start(next);
  pause.opened();
  t.mock.timers.tick(600_000);
  assert.equal(runs, 0, 'still open');
  pause.end();
  pause.end();
  assert.equal(runs, 1, 'closed');
  pause.start(next);
  t.mock.timers.tick(2999);
  assert.equal(runs, 1);
  t.mock.timers.tick(1);
  assert.equal(runs, 2, 'never opened');
  pause.end();
  assert.equal(runs, 2);
});
test('purchase: pending payments and other products do not unlock', () => {
  assert.equal(unlocksAdFree({ productId: 'remove_ads', purchaseState: 'purchased' }), true);
  assert.equal(unlocksAdFree({ productId: 'remove_ads', purchaseState: 'pending' }), false);
  assert.equal(unlocksAdFree({ productId: 'other', purchaseState: 'purchased' }), false);
});
