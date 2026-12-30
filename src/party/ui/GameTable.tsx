import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../../ui/Confetti';
import { buzzWin, tapHeavy } from '../../ui/haptics';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { Tabs } from '../../ui/Tabs';
import { ToyButton } from '../../ui/ToyButton';
import { partyGame } from '../games/registry';
import type { PartyGameProps } from '../games/types';
import { RULES, type RoomAction, type RoomView } from '../logic/room';
import { MAX_PLAYERS, type PlayerId } from '../logic/types';
import type { InkRow } from '../net/api';
import type { RoomClient, RoomSnapshot } from '../net/RoomClient';
import { Clock, PARTY_COLORS, Page, Panel, Say, Big, nameList, type Who } from './bits';

const NO_INK: InkRow[] = [];
/** Time to see the last move before the result covers it. */
const RESULT_MS = 1_600;

/** A game in progress: the shared table on one tab, the player's own cards or answers on the other. */
export function GameTable({ client, snap, game, onAct }: { client: RoomClient; snap: RoomSnapshot; game: NonNullable<RoomView['game']>; onAct: (action: RoomAction) => void }) {
  const def = partyGame(game.id);
  const { me, people, ink, room, host, busy } = snap;
  const no = room!.no;
  const { status } = game;
  const over = status.winners !== null;
  const playing = def.players(game.view).includes(me);
  const myTurn = !over && status.waitingFor.includes(me);
  const [tab, setTab] = useState<'group' | 'mine'>(playing ? 'mine' : 'group');
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [card, setCard] = useState(false);

  useEffect(() => {
    if (myTurn) tapHeavy();
  }, [myTurn]);
  useEffect(() => {
    if (!over) return;
    buzzWin();
    const id = setTimeout(() => {
      setCard(true);
      // Everyone ends up looking at the same table, with the final score.
      setTab('group');
    }, RESULT_MS);
    return () => clearTimeout(id);
  }, [over]);

  const who = useCallback<Who>((id: PlayerId) => {
    const p = people[id];
    return p ? { name: p.name, color: PARTY_COLORS[p.color] } : { name: 'Someone', color: '#6B6780' };
  }, [people]);
  const send = useCallback((move: unknown) => client.act({ t: 'move', no, move }), [client, no]);
  // Turns are numbered across games, so strokes of an earlier drawing never show up in a new one.
  const inkOf = useCallback((t: number) => (ink[0]?.turn === no * 100 + t ? ink : NO_INK), [ink, no]);
  const sendInk = useCallback((t: number, data: unknown) => client.sendInk(no * 100 + t, data), [client, no]);

  const props: PartyGameProps<unknown, unknown> = { view: game.view, me, who, send, busy, now: client.now, ink: inkOf, sendInk };
  const clock = over ? null : def.clock(game.view);
  const winners = status.winners ?? [];
  const here = snap.players.filter((p) => p.online);
  const canAgain = here.length >= RULES[game.id].min;
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <View style={styles.top}>
        <Tabs items={[{ key: 'group', label: 'Group' }, { key: 'mine', label: def.mine, alert: myTurn && tab === 'group' }]} value={tab} onChange={setTab} />
        {clock ? <Clock ends={clock.ends} total={clock.total} now={client.now} color={def.onStage} /> : null}
      </View>
      {/* Both stay mounted, so a half-typed clue or an open card is still there after a look at the table. */}
      <View style={[styles.fill, tab !== 'group' && styles.hidden, card && styles.aboveCard]}><def.Group {...props} /></View>
      <View style={[styles.fill, tab !== 'mine' && styles.hidden, card && styles.aboveCard]}>
        {playing ? <def.Mine {...props} /> : (
          <Page style={{ justifyContent: 'center' }}><Panel><Big>You are watching</Big><Say>{over ? 'This game is over.' : 'You can join in when the next game starts.'}</Say></Panel></Page>
        )}
      </View>
      {over && box.width ? <Confetti width={box.width} height={box.height} /> : null}
      {card ? (
        <View style={styles.cardWrap}>
          <Animated.View entering={ZoomIn.springify().damping(13).stiffness(180).mass(1)} style={styles.card}>
            <Text style={styles.result} accessibilityLiveRegion="assertive">
              {winners.length === 0 ? 'Nobody wins this one' : winners.length > 1 ? `${nameList(winners.map((w) => who(w).name))} tie!` : winners[0] === me ? 'You win!' : `${who(winners[0]).name} wins!`}
            </Text>
            {host === me ? (
              <View style={styles.buttons}>
                <ToyButton label="Other games" onPress={() => onAct({ t: 'lobby' })} disabled={busy} color="#E9E6F0" edge="#B9B3C8" style={{ flex: 1 }} />
                <ToyButton label="Play again" onPress={() => onAct({ t: 'start', game: game.id, players: here.slice(0, MAX_PLAYERS).map((p) => p.id) })} disabled={busy || !canAgain} color="#FFC933" edge="#B88700" style={{ flex: 1 }} />
              </View>
            ) : <Text style={styles.wait}>{host === null ? 'Waiting' : `Waiting for ${who(host).name} to pick the next game.`}</Text>}
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  top: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, gap: 8 },
  fill: { flex: 1 },
  aboveCard: { paddingBottom: 170 },
  hidden: { display: 'none' },
  cardWrap: { position: 'absolute', left: 0, right: 0, bottom: 20, alignItems: 'center', paddingHorizontal: 16, pointerEvents: 'box-none' },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 28, padding: 20, gap: 14, boxShadow: '0 10px 40px rgba(0,0,0,.35)' },
  result: { fontFamily: DISPLAY, fontSize: 32, textAlign: 'center', color: INK },
  buttons: { flexDirection: 'row', gap: 12 },
  wait: { fontFamily: BODY, fontSize: 16, color: INK, textAlign: 'center' },
});
