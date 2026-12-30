/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTIONS } from '../src/party/data/questions';
import { SKETCH_WORDS, TOPICS } from '../src/party/data/words';
import { CRAZY_TURN_MS, canPlay, crazy, isWild, suitOf, type CrazyState } from '../src/party/logic/crazy';
import { FACES, countFace, dice, raises, type DiceState } from '../src/party/logic/dice';
import { applyInk, readInk, strokePath } from '../src/party/logic/ink';
import { cleanCode, inviteLink, readInvite } from '../src/party/logic/invite';
import { hostOf, pollDelay } from '../src/party/logic/players';
import { EMPTY_ROOM, RULES, reduceRoom, viewRoom, viewsFor, type PartyGameId, type RoomAction, type RoomState } from '../src/party/logic/room';
import { blanks, sketch, type SketchState } from '../src/party/logic/sketch';
import { accused, clueProblem, spy, wordText, type SpyState } from '../src/party/logic/spy';
import { almost, plain } from '../src/party/logic/text';
import { TRIVIA_ASK_MS, trivia, type TriviaState } from '../src/party/logic/trivia';
import { pickFresh, type Ctx } from '../src/party/logic/types';
import type { InkRow, PartyApi, RoomPlayer } from '../src/party/net/api';
import { RoomClient } from '../src/party/net/RoomClient';

const rng = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const at = (now: number, seed = 1): Ctx => ({ now, random: rng(seed) });

test('content: no repeats, and every answer list has four different options', () => {
  assert.equal(new Set(QUESTIONS.map((q) => q[0])).size, QUESTIONS.length);
  for (const [q, ...options] of QUESTIONS) assert.equal(new Set(options).size, 4, q);
  assert.equal(new Set(SKETCH_WORDS.map(plain)).size, SKETCH_WORDS.length);
  for (const t of TOPICS) assert.ok(new Set(t.words.map(plain)).size === t.words.length && t.words.length >= 8, t.name);
  // Three words for each of eight artists, and a second game without repeats.
  assert.ok(SKETCH_WORDS.length >= 48);
});
test('content: fresh picks come before used ones', () => {
  const picks = pickFresh(10, 4, [0, 1, 2, 3, 4, 5, 6], rng(3));
  assert.deepEqual(picks.slice(0, 3).sort(), [7, 8, 9]);
  assert.equal(new Set(picks).size, 4);
});

/** Plays random legal and illegal moves until the game ends. */
function playOut(id: PartyGameId, players: number[], seed: number, check: (s: unknown) => void) {
  const rules = RULES[id];
  const random = rng(seed);
  const pickOne = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  let now = 1_000_000;
  let s: unknown = rules.start(players, { now, random }, []);
  let steps = 0;
  while (rules.status(s).winners === null) {
    assert.ok(++steps < 6000, `${id} never ends`);
    // Everything goes through the database as JSON.
    s = JSON.parse(JSON.stringify(s));
    check(s);
    const { waitingFor, deadline } = rules.status(s);
    assert.ok(deadline !== null, 'a running game always moves on by itself');
    now += 700;
    const who = waitingFor.length ? pickOne(waitingFor) : pickOne(players);
    const move = randomMove(id, s, who, now, pickOne, random);
    const next = move && random() > 0.05 ? rules.move(s, who, move, { now, random }) : null;
    if (next) s = next;
    else {
      now = Math.max(now, deadline!);
      s = rules.timeout(s, { now, random });
    }
  }
  check(s);
  return { s, steps };
}
function randomMove(id: PartyGameId, s: unknown, who: number, now: number, pickOne: <T>(l: readonly T[]) => T, random: () => number): unknown {
  if (id === 'crazy') {
    const c = s as CrazyState;
    const ok = c.hands[who]?.filter((k) => canPlay(k, c.pile[c.pile.length - 1], c.suit)) ?? [];
    return ok.length ? { t: 'play', card: pickOne(ok), suit: Math.floor(random() * 4) } : c.drawn ? { t: 'pass' } : { t: 'draw' };
  }
  if (id === 'dice') {
    const d = s as DiceState;
    if (d.bid && random() < 0.4) return { t: 'liar' };
    return { t: 'bid', n: (d.bid?.n ?? 0) + 1, face: pickOne(FACES) };
  }
  if (id === 'trivia') return { t: 'answer', i: (s as TriviaState).i, a: Math.floor(random() * 4), at: now };
  if (id === 'spy') {
    const p = s as SpyState;
    if (p.phase === 'clue') return { t: 'clue', text: `clue ${Math.floor(random() * 1e6)}` };
    if (p.phase === 'vote') return { t: 'vote', who: pickOne(p.players.filter((x) => x !== who)) };
    return p.phase === 'guess' ? { t: 'guess', k: Math.floor(random() * 8) } : null;
  }
  const k = s as SketchState;
  if (k.phase === 'pick') return { t: 'choose', turn: k.t, k: 1 };
  return k.phase === 'draw' ? { t: 'guess', turn: k.t, text: random() < 0.3 ? SKETCH_WORDS[k.word!] : 'something else' } : null;
}

for (const id of Object.keys(RULES) as PartyGameId[]) {
  test(`${id}: random games of every size end, with every state valid`, () => {
    for (let n = RULES[id].min; n <= 8; n++)
      for (let seed = 1; seed <= 6; seed++) {
        const players = Array.from({ length: n }, (_, i) => i * 3 + 1);
        playOut(id, players, seed * 31 + n, (s) => {
          if (id !== 'crazy') return;
          const c = s as CrazyState;
          const all = [...c.deck, ...c.pile, ...Object.values(c.hands).flat()];
          assert.equal(all.length, n > 5 ? 104 : 52);
          assert.equal(new Set(all).size, all.length, 'no card is lost or doubled');
        });
      }
  });
  test(`${id}: players can leave at any moment without breaking the game`, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rules = RULES[id];
      const random = rng(seed);
      let players = [1, 2, 3, 4, 5];
      let now = 5_000;
      let s = rules.start(players, { now, random }, []);
      for (let step = 0; rules.status(s).winners === null; step++) {
        assert.ok(step < 6000);
        const st = rules.status(s);
        for (const p of st.waitingFor) assert.ok(players.includes(p), 'never waits for someone who left');
        now += 500;
        if (random() < 0.08) {
          const gone = players[Math.floor(random() * players.length)];
          players = players.filter((p) => p !== gone);
          s = rules.leave(s, gone, { now, random });
        } else {
          const who = st.waitingFor[0];
          const move = who === undefined ? null : randomMove(id, s, who, now, (l) => l[Math.floor(random() * l.length)], random);
          s = (move && rules.move(s, who, move, { now, random })) || rules.timeout(s, { now: Math.max(now, st.deadline!), random });
        }
        for (const p of [...players, null]) rules.view(s, p);
      }
      // Dice and cards also drop players who time out twice.
      for (const w of rules.status(s).winners!) assert.ok(players.includes(w), 'a winner is still in the room');
    }
  });
}

test('crazy eights: a two hits the next player, a queen skips, an ace turns the game around', () => {
  const base: CrazyState = {
    order: [1, 2, 3], hands: { 1: [1, 11, 0, 7, 5], 2: [20], 3: [21] }, deck: [30, 31, 32, 33], pile: [4], suit: 0, turn: 1, dir: 1, drawn: false, missed: {}, log: [], deadline: 0, winner: null,
  };
  const two = crazy.move(base, 1, { t: 'play', card: 1 }, at(10))!;
  assert.equal(two.hands[2].length, 3);
  assert.equal(two.turn, 3);
  assert.equal(two.deadline, 10 + CRAZY_TURN_MS);
  const queen = crazy.move(base, 1, { t: 'play', card: 11 }, at(0))!;
  assert.deepEqual([queen.turn, queen.hands[2].length], [3, 1]);
  const ace = crazy.move(base, 1, { t: 'play', card: 0 }, at(0))!;
  assert.deepEqual([ace.turn, ace.dir], [3, -1]);
  const eight = crazy.move(base, 1, { t: 'play', card: 7, suit: 3 }, at(0))!;
  assert.deepEqual([eight.turn, eight.suit], [2, 3]);
  assert.equal(crazy.move(base, 1, { t: 'play', card: 7 }, at(0)), null, 'an eight needs a suit');
  assert.equal(crazy.move(base, 2, { t: 'play', card: 20 }, at(0)), null, 'not your turn');
  assert.equal(crazy.move(base, 1, { t: 'pass' }, at(0)), null, 'no passing before drawing');
});
test('crazy eights: the played cards are shuffled back in, and the last card wins', () => {
  const s: CrazyState = { order: [1, 2], hands: { 1: [20], 2: [22, 23] }, deck: [], pile: [50, 51, 4], suit: 0, turn: 1, dir: 1, drawn: false, missed: {}, log: [], deadline: 0, winner: null };
  const drew = crazy.move(s, 1, { t: 'draw' }, at(0))!;
  assert.equal(drew.hands[1].length, 2);
  assert.deepEqual([drew.pile, drew.deck.length], [[4], 1]);
  const won = crazy.move({ ...s, hands: { 1: [6], 2: [22] } }, 1, { t: 'play', card: 6 }, at(0))!;
  assert.deepEqual(crazy.status(won).winners, [1]);
  assert.ok(!isWild(6) && suitOf(6) === 0);
});
test("liar's dice: ones are wild, bids must go up, and the loser drops a die", () => {
  assert.equal(countFace({ 1: [1, 3, 3], 2: [3, 5] }, 3), 4);
  assert.ok(raises({ by: 1, n: 2, face: 4 }, 2, 5) && raises({ by: 1, n: 2, face: 4 }, 3, 2));
  assert.ok(!raises({ by: 1, n: 2, face: 4 }, 2, 4) && !raises({ by: 1, n: 2, face: 4 }, 1, 6));
  const s: DiceState = { order: [1, 2], dice: { 1: [1, 3, 3], 2: [3, 5] }, turn: 2, bid: { by: 1, n: 4, face: 3 }, phase: 'bid', reveal: null, out: [], missed: {}, deadline: 0 };
  const honest = dice.move(s, 2, { t: 'liar' }, at(0))!;
  assert.deepEqual(honest.reveal, { caller: 2, count: 4, loser: 2 });
  const next = dice.timeout(honest, at(99_999));
  assert.deepEqual([next.dice[2].length, next.dice[1].length, next.turn, next.bid], [1, 3, 2, null]);
  const bluff = dice.move({ ...s, bid: { by: 1, n: 5, face: 3 } }, 2, { t: 'liar' }, at(0))!;
  assert.equal(bluff.reveal!.loser, 1);
  assert.equal(dice.move(s, 2, { t: 'bid', n: 6, face: 3 }, at(0)), null, 'more dice than there are');
});
test('trivia: points for being right, more for being quick, none for claiming the future', () => {
  let s = trivia.start([1, 2, 3], at(0), []);
  const right = s.mix[0].indexOf(0);
  const open = s.opens;
  s = trivia.move(s, 1, { t: 'answer', i: 0, a: right, at: open + TRIVIA_ASK_MS / 2 }, at(open + 9_000))!;
  assert.equal(trivia.move(s, 1, { t: 'answer', i: 0, a: 0, at: open }, at(open + 9_000)), null, 'one answer each');
  assert.equal(trivia.view(s, 2).right, null);
  assert.equal(trivia.view(s, 2).picks, null);
  s = trivia.move(s, 2, { t: 'answer', i: 0, a: right, at: open - 5_000 }, at(open + 9_000))!;
  s = trivia.move(s, 3, { t: 'answer', i: 0, a: (right + 1) % 4, at: open }, at(open + 9_000))!;
  assert.equal(s.phase, 'reveal');
  assert.deepEqual(s.scores, { 1: 150, 2: 250, 3: 0 });
  assert.equal(s.fastest, 2);
});
test('spy: only the others see the word, and the clue may not give it away', () => {
  const s = spy.start([1, 2, 3, 4, 5], at(0, 7), []);
  const word = wordText(s.words[0]);
  for (const p of [1, 2, 3, 4, 5]) {
    const v = spy.view(s, p);
    assert.equal(v.word, p === s.spy ? null : word);
    assert.equal(v.spy, null);
    if (p === s.spy) assert.ok(!JSON.stringify(v).includes(word));
  }
  assert.equal(spy.view(s, null).word, null);
  assert.ok(clueProblem('Pizzas', 'Pizza', []));
  assert.ok(clueProblem('hot!', 'Pizza', [{ who: 1, text: 'Hot' }]));
  assert.equal(clueProblem('Pizza', null, []), null, 'the spy is not told');
  assert.equal(clueProblem('round', 'Pizza', []), null);
});
test('spy: votes and points', () => {
  assert.equal(accused({ 1: 2, 2: 1, 3: 2 }), 2);
  assert.equal(accused({ 1: 2, 2: 1 }), null);
  assert.equal(accused({}), null);
  const start = { ...spy.start([1, 2, 3], at(0, 5), []), phase: 'vote' as const, spy: 1, queue: [] };
  const vote = (votes: Record<number, number>) => Object.entries(votes).reduce<SpyState>((s, [by, who]) => spy.move(s, Number(by), { t: 'vote', who }, at(1))!, start);
  const caught = vote({ 1: 2, 2: 1, 3: 1 });
  assert.equal(caught.phase, 'guess');
  assert.ok(caught.choices.includes(caught.words[0]) && new Set(caught.choices).size === 8);
  assert.equal(spy.view(caught, 2).choices, null);
  const wrong = spy.move(caught, 1, { t: 'guess', k: caught.choices.findIndex((w) => w !== caught.words[0]) }, at(2))!;
  assert.deepEqual(wrong.gains, { 1: 0, 2: 2, 3: 2 });
  const lucky = spy.move(caught, 1, { t: 'guess', k: caught.choices.indexOf(caught.words[0]) }, at(2))!;
  assert.deepEqual(lucky.gains, { 1: 2, 2: 1, 3: 1 });
  assert.deepEqual(vote({ 1: 2, 2: 3, 3: 1 }).gains, { 1: 3, 2: 0, 3: 1 });
});
test('sketch: guessers never receive the word, the feed hides right guesses, the hint shows one letter', () => {
  let s = sketch.start([1, 2, 3, 4], at(0), []);
  const artist = s.artists[0];
  const [a, b] = [1, 2, 3, 4].filter((p) => p !== artist);
  assert.equal(sketch.view(s, a).choices, null);
  s = sketch.move(s, artist, { t: 'choose', turn: 0, k: 2 }, at(100))!;
  const word = SKETCH_WORDS[s.word!];
  s = sketch.move(s, a, { t: 'guess', turn: 0, text: ` ${word.toUpperCase()}! ` }, at(200))!;
  assert.equal(sketch.view(s, a).word, word);
  assert.ok(!JSON.stringify(sketch.view(s, b)).toLowerCase().includes(`"${word}"`));
  assert.equal(sketch.move(s, artist, { t: 'guess', turn: 0, text: 'x' }, at(200)), null, 'the artist cannot guess');
  const hinted = sketch.timeout(s, at(s.deadline));
  assert.equal(sketch.view(hinted, b).blanks, blanks(word, true));
  const done = sketch.timeout(hinted, at(hinted.deadline));
  assert.deepEqual([done.phase, done.gains[artist], done.gains[a]], ['reveal', 50, 150]);
  assert.equal(blanks('ice cream', true), 'i__ _____');
});
test('text: guesses forgive case, accents and signs, and near misses are spotted', () => {
  assert.equal(plain(' Ice-Créam!'), 'icecream');
  assert.ok(almost('gutar', 'guitar') && almost('guitarr', 'guitar') && almost('guiter', 'guitar'));
  assert.ok(!almost('guitar', 'guitar') && !almost('car', 'cat') && !almost('guta', 'guitar'));
});
test('invites: the QR code is read back, other codes are ignored', () => {
  assert.equal(readInvite(inviteLink('BCDFG')), 'BCDFG');
  assert.equal(readInvite(' bcdfg '), 'BCDFG');
  assert.equal(readInvite('https://example.com/party/BCDFG?x=1'), 'BCDFG');
  assert.equal(readInvite('https://example.com/menu'), null);
  assert.equal(readInvite('WIFI:S:home;P:secret;;'), null);
  assert.equal(readInvite('tinyrivals://party/AEIOU'), null);
  assert.equal(cleanCode('bcd-fg h'), 'BCDFG');
});
test('ink: pieces of a stroke are joined, undo and clear work, and junk is left out', () => {
  const piece = (s: number, p: number[]) => ({ s, c: '#1C1A24', w: 12, p });
  const two = applyInk([], [piece(1, [0, 0]), piece(2, [5, 5]), piece(1, [10, 10])]);
  assert.deepEqual(two.map((x) => x.p), [[0, 0, 10, 10], [5, 5]]);
  assert.deepEqual(applyInk(two, [{ undo: 2 }]).map((x) => x.s), [1]);
  assert.deepEqual(applyInk(two, [{ clear: true }]), []);
  assert.equal(readInk([piece(1, [0, 0]), piece(1, [0]), piece(1, [0, 2000]), { ...piece(1, [0, 0]), c: 'url(x)' }, null, 'x', { undo: 1 }]).length, 2);
  assert.deepEqual(readInk('nonsense'), []);
  assert.equal(strokePath([1, 2]), 'M1 2l0.1 0');
  assert.equal(strokePath([0, 0, 10, 10, 20, 0]), 'M0 0Q10 10 15 5L20 0');
});

test('room: start, crowns, late taps and early timeouts', () => {
  let room: RoomState = EMPTY_ROOM;
  assert.equal(reduceRoom(room, { t: 'start', game: 'spy', players: [1, 2] }, 1, at(0)), null, 'too few players');
  room = reduceRoom(room, { t: 'start', game: 'dice', players: [1, 2] }, 1, at(0))!;
  assert.equal(reduceRoom(room, { t: 'start', game: 'dice', players: [1, 2] }, 2, at(0)), null, 'already running');
  assert.equal(reduceRoom(room, { t: 'timeout', no: 1 }, 1, at(10)), null, 'the deadline has not passed');
  assert.equal(reduceRoom(room, { t: 'move', no: 0, move: { t: 'bid', n: 1, face: 2 } }, 1, at(10)), null, 'a move for another game');
  room = reduceRoom(room, { t: 'leave' }, 2, at(10))!;
  assert.deepEqual(room.crowns, { 1: 1 });
  assert.equal(reduceRoom(room, { t: 'timeout', no: 1 }, 1, at(1e9)), null, 'the game is over');
  assert.deepEqual(Object.keys(viewsFor(room, [1, 5])), ['1', '5', 'watch']);
  assert.equal(viewRoom(room, 5).crowns[1], 1);
});
test('room: the oldest player who is around is the host', () => {
  const p = (id: number, online: boolean): RoomPlayer => ({ id, name: `P${id}`, color: id, online });
  assert.equal(hostOf([p(0, false), p(1, true), p(2, true)]), 1);
  assert.equal(hostOf([p(0, false), p(1, false)]), 0);
  assert.equal(hostOf([]), null);
});
test('polling: quick while others move, slow on your own turn, backing off without a connection', () => {
  const room = viewRoom(reduceRoom(EMPTY_ROOM, { t: 'start', game: 'crazy', players: [1, 2] }, 1, at(0))!, 1);
  const [turn] = room.game!.status.waitingFor;
  assert.ok(pollDelay(room, turn, 0, 0) > pollDelay(room, turn === 1 ? 2 : 1, 0, 0));
  assert.deepEqual([1, 2, 3, 9].map((n) => pollDelay(room, 1, 0, n)), [1000, 2000, 4000, 8000]);
});

/** The database functions, in memory. */
function fakeServer() {
  const db = { version: 1, state: null as RoomState | null, views: {} as Record<string, unknown>, ink: [] as InkRow[], tokens: ['a', 'b', 'c', 'd'], conflicts: 0 };
  const lag = () => new Promise<void>((r) => setTimeout(r, Math.random() * 4));
  const players = () => db.tokens.map((t, id) => ({ id, name: t, color: id, online: true }));
  const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  const api = {
    poll: async (_c: string, token: string, version: number, ink: number) => {
      await lag();
      const me = db.tokens.indexOf(token);
      const view = version !== db.version ? (db.views[me] ?? db.views.watch ?? null) : null;
      return copy({ now: Date.now(), me, version: db.version, view, players: players(), ink: db.ink.filter((r) => r.id > ink) });
    },
    read: async (_c: string, token: string) => {
      await lag();
      return copy({ now: Date.now(), me: db.tokens.indexOf(token), version: db.version, state: db.state, players: players() });
    },
    write: async (_c: string, _t: string, version: number, state: RoomState, views: Record<string, unknown>) => {
      await lag();
      if (version !== db.version) {
        db.conflicts++;
        return { conflict: true as const };
      }
      Object.assign(db, copy({ version: version + 1, state, views }));
      return { version: db.version };
    },
  };
  return { db, api: api as unknown as PartyApi };
}
test('client: four phones answering at once all get their answer saved', async () => {
  const { db, api } = fakeServer();
  const phones = db.tokens.map((token, id) => new RoomClient(api, { code: 'BCDFG', token, id }));
  const act = (i: number, a: RoomAction) => phones[i].act(a);
  assert.equal(await act(0, { t: 'start', game: 'trivia', players: [0, 1, 2, 3] }), 'ok');
  const results = await Promise.all(phones.map((_, i) => act(i, { t: 'move', no: 1, move: { t: 'answer', i: 0, a: i, at: Date.now() } })));
  assert.deepEqual(results, ['ok', 'ok', 'ok', 'ok']);
  assert.ok(db.conflicts > 0, 'they did collide');
  const game = db.state!.game!.state as TriviaState;
  assert.deepEqual([game.phase, Object.keys(game.answers).length], ['reveal', 4]);
  assert.equal(await act(2, { t: 'move', no: 1, move: { t: 'answer', i: 0, a: 1, at: 0 } }), 'stale');
  phones.forEach((p) => p.stop());
});
test('client: polling brings a move to the other phones', async () => {
  const { api } = fakeServer();
  const [a, b] = [new RoomClient(api, { code: 'BCDFG', token: 'a', id: 0 }), new RoomClient(api, { code: 'BCDFG', token: 'b', id: 1 })];
  await a.act({ t: 'pick', game: 'sketch' });
  const seen = new Promise<void>((done) => b.subscribe(() => b.getSnapshot().room?.pick === 'sketch' && done()));
  b.start();
  await seen;
  assert.equal(b.getSnapshot().link, 'live');
  assert.equal(b.getSnapshot().host, 0);
  b.stop();
});
