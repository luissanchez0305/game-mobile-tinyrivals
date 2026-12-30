/// <reference types="node" />
/** Plays through every database function once, against the server named in .env. Run it after setting up Supabase. */
import assert from 'node:assert/strict';
import { EMPTY_ROOM, reduceRoom, viewsFor } from '../src/party/logic/room';
import { createApi, type Seat } from '../src/party/net/api';
import { PARTY_SERVER } from '../src/party/net/config';

async function main() {
  assert.ok(PARTY_SERVER, 'Put EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY in .env first.');
  const api = createApi(PARTY_SERVER);
  const step = async (name: string, run: () => Promise<void>) => {
    const t = Date.now();
    await run();
    console.log(`ok  ${name} (${Date.now() - t} ms)`);
  };
  let ana!: Seat;
  let ben!: Seat;
  await step('open a room', async () => {
    ana = (await api.create('Ana')) as Seat;
    assert.match(ana.code, /^[A-Z]{5}$/);
  });
  await step('join it, and get the same seat back', async () => {
    ben = (await api.join(ana.code.toLowerCase(), 'Ben', null)) as Seat;
    assert.notEqual(ben.token, ana.token);
    assert.deepEqual(await api.join(ana.code, 'Ben', ben.token), ben);
    assert.deepEqual(await api.join('AAAAA', 'Ben', null), { error: 'no_room' });
  });
  await step('save a move, and refuse one that came too late', async () => {
    const r = await api.read(ana.code, ana.token);
    assert.ok(!r.gone);
    const state = reduceRoom(r.state ?? EMPTY_ROOM, { t: 'start', game: 'crazy', players: [ana.id, ben.id] }, ana.id, { now: r.now, random: Math.random })!;
    assert.ok((await api.write(ana.code, ana.token, r.version, state, viewsFor(state, [ana.id, ben.id]))).version);
    assert.ok((await api.write(ben.code, ben.token, r.version, state, {})).conflict);
  });
  await step('poll: each player gets their own hand and nobody else gets it', async () => {
    const [a, b] = await Promise.all([ana, ben].map((s) => api.poll(s.code, s.token, 0, 0)));
    assert.ok(!a.gone && !b.gone);
    assert.notDeepEqual((a.view!.game!.view as { hand: number[] }).hand, (b.view!.game!.view as { hand: number[] }).hand);
    const again = await api.poll(ana.code, ana.token, a.version, 0);
    assert.ok(!again.gone && again.view === null, 'nothing new, nothing sent');
    assert.ok((await api.poll(ana.code, '00000000-0000-0000-0000-000000000000', 0, 0)).gone, 'strangers see nothing');
  });
  await step('send a drawing', async () => {
    assert.ok((await api.ink(ana.code, ana.token, 1, [{ s: 1, c: '#000000', w: 10, p: [1, 2] }])).ok);
    const b = await api.poll(ben.code, ben.token, 0, 0);
    assert.ok(!b.gone && b.ink.length === 1);
  });
  await step('the tables cannot be read directly', async () => {
    for (const profile of ['public', 'party']) {
      const res = await fetch(`${PARTY_SERVER!.url}/rest/v1/rooms`, { headers: { apikey: PARTY_SERVER!.key, 'Accept-Profile': profile } });
      assert.ok(!res.ok, `the "${profile}" schema shows the rooms table`);
    }
  });
  await step('leave: the last one out closes the room', async () => {
    await api.leave(ana.code, ana.token);
    await api.leave(ben.code, ben.token);
    assert.deepEqual(await api.join(ana.code, 'Cat', null), { error: 'no_room' });
  });
  console.log('The server is ready for group games.');
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
