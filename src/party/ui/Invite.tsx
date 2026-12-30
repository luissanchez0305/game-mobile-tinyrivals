import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { inviteLink } from '../logic/invite';

/** The code that brings the others in: to scan, or to read out loud. */
export function Invite({ code, size = 190 }: { code: string; size?: number }) {
  return (
    <View style={styles.card}>
      <View accessible accessibilityRole="image" accessibilityLabel={`QR code for room ${code.split('').join(' ')}`}>
        <QRCode value={inviteLink(code)} size={size} color={INK} backgroundColor="#fff" ecl="M" />
      </View>
      <Text style={styles.code} accessibilityLabel={`Room code ${code.split('').join(' ')}`}>{code}</Text>
      <Text style={styles.how}>In the app: Group, then Scan to join</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 26, padding: 18, alignItems: 'center', gap: 8 },
  code: { fontFamily: DISPLAY, fontSize: 42, letterSpacing: 6, color: INK, marginTop: 4 },
  how: { fontFamily: BODY, fontSize: 15, color: '#4A4756', textAlign: 'center' },
});
