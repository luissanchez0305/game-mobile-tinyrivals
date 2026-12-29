import { Pressable, StyleSheet, Text } from 'react-native';
import { useMonetization } from '../monetization';
import { Sheet } from './Sheet';
import { BODY, INK } from './theme';
import { ToyButton } from './ToyButton';

export function RemoveAdsSheet({ onClose }: { onClose: () => void }) {
  const m = useMonetization();
  return (
    <Sheet title={m.adFree ? 'Ads are off' : 'Play without ads'} onClose={onClose}>
      <Text style={styles.text}>{m.adFree ? 'Thank you for supporting the app.' : 'Pay once and every ad is gone for good, in every game.'}</Text>
      {m.notice ? <Text style={[styles.text, styles.notice]} accessibilityLiveRegion="polite">{m.notice}</Text> : null}
      {m.adFree ? null : (
        <>
          <ToyButton label={m.busy ? 'One moment...' : m.price ? `Remove ads for ${m.price}` : 'Remove ads'} onPress={m.buy} disabled={m.busy} color="#37D67A" edge="#16874A" />
          <Pressable onPress={m.restore} disabled={m.busy} accessibilityRole="button" style={styles.link}><Text style={styles.linkText}>Restore purchase</Text></Pressable>
        </>
      )}
      {m.openPrivacyOptions ? <Pressable onPress={m.openPrivacyOptions} accessibilityRole="button" style={styles.link}><Text style={styles.linkText}>Ad privacy choices</Text></Pressable> : null}
      <Pressable onPress={onClose} accessibilityRole="button" style={styles.link}><Text style={styles.linkText}>Close</Text></Pressable>
    </Sheet>
  );
}
const styles = StyleSheet.create({
  text: { fontFamily: BODY, fontSize: 17, lineHeight: 24, color: INK },
  notice: { backgroundColor: '#FFF0C2', borderRadius: 12, padding: 12, fontSize: 15 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: BODY, fontSize: 16, color: INK, textDecorationLine: 'underline' },
});
