import type { Winner } from './types';

/** Distances are in "car lengths", so the race plays the same on every screen size. */
export const LANES = 3;
export const TRACK_LENGTH = 200;
const TOP_SPEED = 7.5;
const NITRO_SPEED = 12;
const ACCEL = 5;
const CRASH_SPEED = 1.2;
const CRASH_TIME = 0.7;
const NITRO_TIME = 1.4;
export const CAR_HALF = 0.5;

export type ItemKind = 'cone' | 'nitro';
export interface Item {
  lane: number;
  at: number;
  kind: ItemKind;
}

export interface Car {
  distance: number;
  speed: number;
  /** Eased lane position, 0 to LANES - 1. */
  x: number;
  crash: number;
  nitro: number;
  /** Index of the next item this car has not passed yet. */
  next: number;
}

export interface Race {
  cars: [Car, Car];
  winner: Winner | null;
}

const newCar = (): Car => ({ distance: 0, speed: 0, x: 1, crash: 0, nitro: 0, next: 0 });
export const startRace = (): Race => ({ cars: [newCar(), newCar()], winner: null });

/** Both players drive the same course, so the race is fair. One lane is always open. */
export function makeCourse(random: () => number = Math.random): Item[] {
  const items: Item[] = [];
  for (let at = 9; at < TRACK_LENGTH - 6; at += 4.6 + random() * 1.8) {
    const open = Math.floor(random() * LANES);
    const both = random() < 0.45;
    const first = (open + 1 + Math.floor(random() * 2)) % LANES;
    items.push({ lane: first, at, kind: 'cone' });
    if (both) items.push({ lane: LANES - open - first, at, kind: 'cone' });
    if (random() < 0.28) items.push({ lane: open, at, kind: 'nitro' });
  }
  return items;
}

function stepCar(car: Car, course: Item[], lane: number, dt: number): Car {
  'worklet';
  const crash = Math.max(0, car.crash - dt);
  let nitro = Math.max(0, car.nitro - dt);
  const target = crash > 0 ? CRASH_SPEED : nitro > 0 ? NITRO_SPEED : TOP_SPEED;
  let speed = car.speed + Math.max(-30 * dt, Math.min((nitro > 0 ? 24 : ACCEL) * dt, target - car.speed));
  const x = car.x + (lane - car.x) * Math.min(1, dt * 14);
  const distance = car.distance + speed * dt;
  let next = car.next;
  let hit = crash;
  while (next < course.length && course[next].at <= distance + CAR_HALF) {
    const item = course[next];
    if (Math.abs(item.lane - x) < 0.5) {
      if (item.kind === 'nitro') nitro = NITRO_TIME;
      else if (hit === 0) {
        hit = CRASH_TIME;
        nitro = 0;
        speed = CRASH_SPEED;
      }
    }
    next++;
  }
  return { distance, speed, x, crash: hit, nitro, next };
}

/** `lanes` is the lane each player is steering towards. */
export function stepRace(race: Race, course: Item[], lanes: readonly number[], dt: number): Race {
  'worklet';
  if (race.winner !== null) return race;
  const a = stepCar(race.cars[0], course, lanes[0], dt);
  const b = stepCar(race.cars[1], course, lanes[1], dt);
  let winner: Winner | null = null;
  if (a.distance >= TRACK_LENGTH || b.distance >= TRACK_LENGTH) {
    winner = a.distance === b.distance ? 'draw' : a.distance > b.distance ? 0 : 1;
  }
  return { cars: [a, b], winner };
}
