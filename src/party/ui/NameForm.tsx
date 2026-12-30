import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { BODY, INK } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { createApi, type JoinError, type PartyApi, type Seat } from '../net/api';
import { PARTY_SERVER } from '../net/config';
import { loadName, saveName, saveSeat } from '../net/session';
import { Big, Page, Panel } from './bits';

const WHY: Record<JoinError, string> = {
  no_room: 'That room does not exist, or it has closed. Check the code.',
  full: 'That room is full. Eight players is the limit.',
  busy: 'The server is busy. Try again in a moment.',
};

/** Asks for a name, then takes a seat. The name is remembered for next time. */
export function NameForm({ title, action, onSubmit, onSeat }: { title: string; action: string; onSubmit: (api: PartyApi, name: string) => Promise<Seat | { error: JoinError }>; onSeat: (seat: Seat) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    // Whatever was typed meanwhile wins over the remembered name.
    void loadName().then((saved) => setName((typed) => typed || saved));
  }, []);
  const submit = async () => {
    if (busy) return;
    if (!name.trim()) return setProblem('What should the others call you?');
    if (!PARTY_SERVER) return setProblem('Group games are not switched on in this version.');
    setBusy(true);
    setProblem(null);
    try {
      const r = await onSubmit(createApi(PARTY_SERVER), name.trim());
      if ('error' in r) return setProblem(WHY[r.error]);
      void saveName(name.trim());
      await saveSeat(r);
      onSeat(r);
    } catch (e) {
      if (__DEV__) console.warn(e);
      setProblem('No connection. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page>
      <Panel style={{ gap: 14, padding: 18 }}>
        <Big>{title}</Big>
        <TextInput value={name} onChangeText={setName} onSubmitEditing={() => void submit()} placeholder="Your name" placeholderTextColor="#75718A" maxLength={12} autoCorrect={false} returnKeyType="go" accessibilityLabel="Your name" style={styles.input} />
        {problem ? <Text style={styles.problem} accessibilityLiveRegion="polite">{problem}</Text> : null}
        <ToyButton label={busy ? 'One moment...' : action} onPress={() => void submit()} disabled={busy} color="#37D67A" edge="#16874A" />
      </Panel>
    </Page>
  );
}
const styles = StyleSheet.create({
  input: { minHeight: 56, borderRadius: 16, borderWidth: 3, borderColor: INK, paddingHorizontal: 14, fontFamily: BODY, fontSize: 22, color: INK, textAlign: 'center' },
  problem: { fontFamily: BODY, fontSize: 16, color: '#B3201C', textAlign: 'center' },
});
