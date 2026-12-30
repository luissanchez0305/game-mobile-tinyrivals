import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { PARTY_GAMES, partyGame } from '../games/registry';
import { RULES, type RoomAction } from '../logic/room';
import { MAX_PLAYERS } from '../logic/types';
import type { RoomSnapshot } from '../net/RoomClient';
import { Avatar, Crown, PARTY_COLORS, Page, Panel, Say } from './bits';
import { Invite } from './Invite';

/** Where everyone gathers between games. */
export function Lobby({ snap, code, onAct }: { snap: RoomSnapshot; code: string; onAct: (action: RoomAction) => void }) {
  const { players, me, host, room, busy } = snap;
  const pick = room?.pick ?? 'crazy';
  const game = partyGame(pick);
  const isHost = host === me;
  const here = players.filter((p) => p.online);
  const missing = RULES[pick].min - here.length;
  const hostName = players.find((p) => p.id === host)?.name ?? 'the host';
  return (
    <View style={{ flex: 1 }}>
      <Page>
        <Invite code={code} size={players.length > 4 ? 140 : 180} />
        <View style={styles.people}>
          {players.map((p) => (
            <View key={p.id} style={styles.person} accessibilityLabel={`${p.name}${p.id === host ? ', host' : ''}${p.online ? '' : ', away'}`}>
              <Avatar person={{ name: p.name, color: PARTY_COLORS[p.color] }} size={32} faded={!p.online} />
              <Text style={[styles.name, !p.online && { opacity: 0.5 }]} numberOfLines={1}>{p.name}{p.id === me ? ' (you)' : ''}</Text>
              {room?.crowns[p.id] ? <View style={styles.crowns}><Crown /><Text style={styles.crownText}>{room.crowns[p.id]}</Text></View> : null}
            </View>
          ))}
        </View>
        <Panel style={{ gap: 12 }}>
          {isHost ? (
            <View style={styles.games} accessibilityRole="radiogroup">
              {PARTY_GAMES.map((g) => (
                <Pressable key={g.id} onPress={() => onAct({ t: 'pick', game: g.id })} disabled={busy} accessibilityRole="radio" accessibilityState={{ checked: g.id === pick }} accessibilityLabel={g.title} style={[styles.game, { backgroundColor: g.color, borderColor: g.id === pick ? INK : 'transparent' }]}>
                  <g.Art size={44} />
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={{ gap: 2 }}>
            <Text style={styles.title}>{game.title}</Text>
            <Say style={{ fontSize: 15, lineHeight: 21 }}>{game.rules[0]}</Say>
          </View>
          {isHost ? null : <Say>{hostName} picks the game and starts it.</Say>}
        </Panel>
      </Page>
      {/* Outside the scrolling part, so it stays in reach with a full room on a small phone. */}
      {isHost ? (
        <View style={styles.start}>
          <ToyButton
            label={missing > 0 ? `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'}` : `Start with ${here.length} players`}
            onPress={() => onAct({ t: 'start', game: pick, players: here.slice(0, MAX_PLAYERS).map((p) => p.id) })}
            disabled={busy || missing > 0} color="#37D67A" edge="#16874A"
          />
        </View>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  start: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 14 },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, paddingRight: 12, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.6)' },
  name: { flex: 1, fontFamily: BODY, fontSize: 16, color: INK },
  crowns: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  crownText: { fontFamily: DISPLAY, fontSize: 16, color: INK },
  games: { flexDirection: 'row', gap: 6 },
  game: { flex: 1, minHeight: 58, borderRadius: 16, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: DISPLAY, fontSize: 24, color: INK, textAlign: 'center' },
});
