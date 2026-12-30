import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMonetization } from '../../monetization';
import { Sheet } from '../../ui/Sheet';
import { BODY, DISPLAY, INK, SUN } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { partyGame } from '../games/registry';
import { isOver, type PartyGameId, type RoomAction } from '../logic/room';
import { createApi, type Seat } from '../net/api';
import { PARTY_SERVER } from '../net/config';
import { RoomClient } from '../net/RoomClient';
import { forgetSeat } from '../net/session';
import { Big, Page, Panel, Say } from './bits';
import { Frame } from './Frame';
import { GameTable } from './GameTable';
import { Invite } from './Invite';
import { Lobby } from './Lobby';

const AWAKE = 'party-room';

/** A seat in a room, from the lobby through any number of games. `wanted` is the game tapped in the menu. */
export function RoomScreen({ seat, wanted, onExit }: { seat: Seat; wanted: PartyGameId | null; onExit: () => void }) {
  const { roundFinished, showAdIfDue } = useMonetization();
  const [client] = useState(() => new RoomClient(createApi(PARTY_SERVER!), seat));
  const snap = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const [sheet, setSheet] = useState<'help' | 'invite' | 'leave' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    // Phones lie on the table between turns. Without this they would lock and drop out.
    // A browser may refuse, which is no reason to stop the game.
    activateKeepAwakeAsync(AWAKE).catch(() => {});
    return () => void deactivateKeepAwake(AWAKE).catch(() => {});
  }, []);
  useEffect(() => {
    client.start();
    const sub = AppState.addEventListener('change', (s) => (s === 'background' ? client.stop() : client.start()));
    return () => {
      sub.remove();
      client.stop();
    };
  }, [client]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3_000);
    return () => clearTimeout(id);
  }, [notice]);

  const act = useCallback(async (action: RoomAction) => {
    if ((await client.act(action)) === 'offline') setNotice('No connection. Try that again.');
  }, [client]);

  const { room, link, host, me } = snap;
  const over = isOver(room);
  useEffect(() => {
    if (over) roundFinished();
  }, [over, roundFinished]);
  // A new room starts out on the game that the host tapped in the menu.
  const fresh = link === 'live' && room === null && host === me;
  useEffect(() => {
    if (fresh && wanted) void client.act({ t: 'pick', game: wanted });
  }, [client, fresh, wanted]);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    void client.leave();
    // An ad in the middle would keep the whole group waiting, so it only comes on the way out.
    void forgetSeat().then(() => showAdIfDue(onExit));
  };

  const game = room?.game ?? null;
  const def = game && partyGame(game.id);
  if (link === 'gone')
    return (
      <Frame title="Room closed" onBack={leave} backLabel="Back to all games" stage={SUN}>
        <Page><Panel style={{ gap: 14 }}><Big>This room has closed</Big><Say>Rooms close when everyone has left, or after a few quiet hours.</Say><ToyButton label="All games" onPress={leave} color="#FFC933" edge="#B88700" /></Panel></Page>
      </Frame>
    );
  const icon = (label: string, text: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.icon}><Text style={[styles.iconText, { color: def?.onStage ?? INK }]}>{text}</Text></Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      <Frame title={def?.title ?? 'Room'} onBack={() => setSheet('leave')} backLabel="Leave the room" stage={def?.stage ?? SUN} onStage={def?.onStage} right={def ? icon('How to play and invite', '?', () => setSheet('help')) : undefined}>
        {link === 'lost' ? <Text style={styles.lost} accessibilityLiveRegion="polite">No connection. Trying again...</Text> : null}
        {link === 'connecting' ? <Page style={{ justifyContent: 'center' }}><Big>Opening the room...</Big></Page>
          : game ? <GameTable key={room!.no} client={client} snap={snap} game={game} onAct={act} />
          : <Lobby snap={snap} code={seat.code} onAct={act} />}
        {notice ? <View style={styles.notice}><Text style={styles.noticeText} accessibilityLiveRegion="assertive">{notice}</Text></View> : null}
      </Frame>
      {sheet === 'help' && def ? (
        <Sheet title={`How to play ${def.title}`} onClose={() => setSheet(null)}>
          {def.rules.map((r) => <Text key={r} style={styles.rule}>{r}</Text>)}
          <ToyButton label="Invite someone" onPress={() => setSheet('invite')} color="#E9E6F0" edge="#B9B3C8" />
          <ToyButton label="Got it" onPress={() => setSheet(null)} color="#FFC933" edge="#B88700" />
        </Sheet>
      ) : null}
      {sheet === 'invite' ? (
        <Sheet title="Invite someone" onClose={() => setSheet(null)}>
          <Invite code={seat.code} />
          <ToyButton label="Done" onPress={() => setSheet(null)} color="#FFC933" edge="#B88700" />
        </Sheet>
      ) : null}
      {sheet === 'leave' ? (
        <Sheet title="Leave the room?" onClose={() => setSheet(null)}>
          <Text style={styles.rule}>The others play on without you.</Text>
          <ToyButton label="Leave" onPress={leave} color="#F9423A" edge="#B3201C" textColor="#fff" />
          <ToyButton label="Stay" onPress={() => setSheet(null)} color="#E9E6F0" edge="#B9B3C8" />
        </Sheet>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontFamily: DISPLAY, fontSize: 28 },
  lost: { fontFamily: BODY, fontSize: 15, color: '#fff', backgroundColor: '#B3201C', textAlign: 'center', paddingVertical: 6 },
  notice: { position: 'absolute', left: 16, right: 16, bottom: 24, alignItems: 'center', pointerEvents: 'none' },
  noticeText: { fontFamily: BODY, fontSize: 16, color: '#fff', backgroundColor: INK, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 12, overflow: 'hidden' },
  rule: { fontFamily: BODY, fontSize: 17, lineHeight: 24, color: INK },
});
