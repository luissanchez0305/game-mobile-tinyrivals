import { hostOf, pollDelay } from '../logic/players';
import { EMPTY_ROOM, reduceRoom, viewsFor, type RoomAction, type RoomView } from '../logic/room';
import type { PlayerId } from '../logic/types';
import type { InkRow, PartyApi, RoomPlayer, Seat } from './api';

export interface RoomSnapshot {
  link: 'connecting' | 'live' | 'lost' | 'gone';
  me: PlayerId;
  players: RoomPlayer[];
  /** Everyone who has been here, so that people who left still have a name on the score board. */
  people: Record<PlayerId, RoomPlayer>;
  host: PlayerId | null;
  room: RoomView | null;
  /** Strokes of the latest drawing. */
  ink: InkRow[];
  /** A move of this player is on its way. */
  busy: boolean;
}
/** `stale` means the move no longer applied, for example because the turn had just ended. */
export type ActResult = 'ok' | 'stale' | 'offline';

const MAX_TRIES = 12;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * One phone's connection to a room. It asks the database for changes over and over, and saves this player's moves.
 *
 * There is no game server: the phone that moves reads the whole game, works out what comes next and writes it back.
 * The database refuses the write if somebody else was quicker, and the phone tries again on top of their move.
 */
export class RoomClient {
  private snap: RoomSnapshot;
  private readonly listeners = new Set<() => void>();
  private version = 0;
  private lastInk = 0;
  private failures = 0;
  private running = false;
  private polling = false;
  private pollTimer: ReturnType<typeof setTimeout> | undefined;
  private turnTimer: ReturnType<typeof setTimeout> | undefined;
  private clock = { offset: 0, trip: Infinity };

  constructor(private readonly api: PartyApi, readonly seat: Seat) {
    this.snap = { link: 'connecting', me: seat.id, players: [], people: {}, host: null, room: null, ink: [], busy: false };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getSnapshot = () => this.snap;
  /** Server time, so that every phone counts down to the same moment. */
  now = () => Date.now() + this.clock.offset;

  start() {
    if (this.running || this.snap.link === 'gone') return;
    this.running = true;
    void this.poll();
  }
  /** Used while the app is in the background, and when leaving the screen. */
  stop() {
    this.running = false;
    clearTimeout(this.pollTimer);
    clearTimeout(this.turnTimer);
  }

  async act(action: RoomAction): Promise<ActResult> {
    if (this.snap.busy) return 'stale';
    this.set({ busy: true });
    try {
      return await this.save(action);
    } catch {
      return 'offline';
    } finally {
      this.set({ busy: false });
    }
  }
  async sendInk(turn: number, data: unknown): Promise<boolean> {
    try {
      return !!(await this.api.ink(this.seat.code, this.seat.token, turn, data)).ok;
    } catch {
      return false;
    }
  }
  /** Gives up the seat. The others play on. */
  async leave(): Promise<void> {
    this.stop();
    try {
      await this.save({ t: 'leave' });
      await this.api.leave(this.seat.code, this.seat.token);
    } catch {
      // Without a connection the turn timer takes care of the empty seat.
    }
  }

  private set(patch: Partial<RoomSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l());
  }

  private sync(now: number, sentAt: number) {
    const trip = Date.now() - sentAt;
    // The quickest answer gives the best estimate. Let it age, in case the phone's clock is changed.
    if (trip <= this.clock.trip * 1.05) this.clock = { offset: now - (sentAt + trip / 2), trip };
    else this.clock.trip *= 1.02;
  }

  private async poll() {
    clearTimeout(this.pollTimer);
    if (!this.running || this.polling) return;
    this.polling = true;
    const { code, token } = this.seat;
    try {
      const sentAt = Date.now();
      const r = await this.api.poll(code, token, this.version, this.lastInk);
      if (r.gone) {
        this.stop();
        this.set({ link: 'gone' });
        return;
      }
      this.sync(r.now, sentAt);
      this.failures = 0;
      const patch: Partial<RoomSnapshot> = {};
      if (this.snap.link !== 'live') patch.link = 'live';
      if (JSON.stringify(r.players) !== JSON.stringify(this.snap.players)) {
        patch.players = r.players;
        patch.people = { ...this.snap.people, ...Object.fromEntries(r.players.map((p) => [p.id, p])) };
        patch.host = hostOf(r.players);
      }
      // An answer that was already under way when this phone saved a move is out of date.
      if (r.version > this.version) {
        this.version = r.version;
        patch.room = r.view;
      }
      const fresh = r.ink.filter((row) => row.id > this.lastInk);
      if (fresh.length) {
        this.lastInk = fresh[fresh.length - 1].id;
        const turn = fresh[fresh.length - 1].turn;
        patch.ink = [...this.snap.ink, ...fresh].filter((row) => row.turn === turn);
      }
      if (Object.keys(patch).length) this.set(patch);
    } catch {
      this.failures++;
      // One lost answer is nothing to worry anyone with.
      if (this.failures > 1 && this.snap.link !== 'lost') this.set({ link: 'lost' });
    } finally {
      this.polling = false;
      this.plan();
    }
  }

  /** Sets the next poll, and the moment to move the game along if whoever is due does not. */
  private plan() {
    clearTimeout(this.pollTimer);
    clearTimeout(this.turnTimer);
    if (!this.running) return;
    const { room, me, players } = this.snap;
    this.pollTimer = setTimeout(() => void this.poll(), pollDelay(room, me, this.now(), this.failures));
    const deadline = room?.game?.status.winners ? null : (room?.game?.status.deadline ?? null);
    if (deadline === null) return;
    // Phones take turns to try, so that normally only one of them does the work.
    const place = Math.max(0, players.filter((p) => p.online).findIndex((p) => p.id === me));
    this.turnTimer = setTimeout(() => void this.save({ t: 'timeout', no: room!.no }).catch(() => {}), Math.max(deadline - this.now(), 0) + 100 + place * 700);
  }

  private async save(action: RoomAction): Promise<ActResult> {
    const { code, token } = this.seat;
    for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
      const sentAt = Date.now();
      const r = await this.api.read(code, token);
      if (r.gone) {
        this.stop();
        this.set({ link: 'gone' });
        return 'stale';
      }
      this.sync(r.now, sentAt);
      const next = reduceRoom(r.state ?? EMPTY_ROOM, action, r.me, { now: r.now, random: Math.random });
      if (!next) {
        void this.poll();
        return 'stale';
      }
      const views = viewsFor(next, r.players.map((p) => p.id));
      const w = await this.api.write(code, token, r.version, next, views);
      if (w.version !== undefined) {
        if (w.version > this.version) {
          this.version = w.version;
          this.set({ room: views[r.me] });
          this.plan();
        }
        return 'ok';
      }
      // Somebody else moved in between. Wait a little, at random, so that two phones do not keep colliding.
      await sleep(Math.random() * 80 * (attempt + 1));
    }
    return 'offline';
  }
}
