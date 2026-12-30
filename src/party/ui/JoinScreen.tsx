import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { buzzWin } from '../../ui/haptics';
import { BODY, DISPLAY, INK, SUN } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { cleanCode, isCode, readInvite } from '../logic/invite';
import { Page, Panel, Say } from './bits';
import { Frame } from './Frame';

/** Point the camera at the host's QR code, or type the five letters under it. */
export function JoinScreen({ onBack, onCode }: { onBack: () => void; onCode: (code: string) => void }) {
  const [permission, ask] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  /** The scanner reports the same code many times a second. */
  const done = useRef(false);
  const enter = (value: string) => {
    if (done.current) return;
    done.current = true;
    buzzWin();
    onCode(value);
  };
  const type = (text: string) => {
    const next = cleanCode(text);
    setCode(next);
    setProblem(null);
    if (isCode(next)) enter(next);
    else if (next.length === 5) setProblem('That is not a room code. Check the letters.');
  };
  return (
    <Frame title="Join a room" onBack={onBack} backLabel="Back to all games" stage={SUN}>
      <Page>
        <View style={styles.camera}>
          {permission?.granted ? (
            <>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  const found = readInvite(data);
                  if (found) enter(found);
                  else if (!problem) setProblem('That QR code is not a Tiny Rivals room.');
                }}
              />
              <View style={styles.aim} />
            </>
          ) : permission ? (
            <View style={styles.ask}>
              <Text style={styles.askText}>{permission.canAskAgain ? "Scan the code on the host's phone." : 'The camera is switched off for this app. You can turn it on in the settings.'}</Text>
              <ToyButton label={permission.canAskAgain ? 'Use the camera' : 'Open settings'} onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())} color="#37D67A" edge="#16874A" />
            </View>
          ) : null}
        </View>
        <Panel style={{ gap: 10 }}>
          <Say>Or type the room code</Say>
          <TextInput value={code} onChangeText={type} placeholder="BCDFG" placeholderTextColor="#A9A4BB" autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Room code" style={styles.input} />
          {problem ? <Text style={styles.problem} accessibilityLiveRegion="polite">{problem}</Text> : null}
        </Panel>
      </Page>
    </Frame>
  );
}
const styles = StyleSheet.create({
  camera: { width: '100%', aspectRatio: 1.15, maxHeight: 420, borderRadius: 28, overflow: 'hidden', backgroundColor: INK, alignItems: 'center', justifyContent: 'center' },
  aim: { width: '58%', aspectRatio: 1, borderRadius: 30, borderWidth: 5, borderColor: SUN },
  ask: { padding: 24, gap: 16, alignItems: 'center' },
  askText: { fontFamily: BODY, fontSize: 18, lineHeight: 25, color: '#fff', textAlign: 'center' },
  input: { minHeight: 64, borderRadius: 16, borderWidth: 3, borderColor: INK, fontFamily: DISPLAY, fontSize: 34, letterSpacing: 8, color: INK, textAlign: 'center' },
  problem: { fontFamily: BODY, fontSize: 16, color: '#B3201C', textAlign: 'center' },
});
