import { useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BODY, INK } from '../ui/theme';
import { BannerFrame } from './BannerFrame';
import { MonetizationContext, useMonetization, type Monetization } from './context';
import { shouldShowAd } from './policy';

/** Stand-in for browsers and Expo Go, which contain neither the ad SDK nor the stores. No money moves here. */
export function PreviewMonetizationProvider({ children }: { children: ReactNode }) {
  const [adFree, setAdFree] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** What to do once the pretend ad is closed. */
  const [ad, setAd] = useState<{ then: () => void } | null>(null);
  const rounds = useRef({ sinceAd: 0, lastAdAt: 0 });
  const value = useMemo<Monetization>(
    () => ({
      ready: true,
      adFree,
      price: '$1.00',
      busy: false,
      notice,
      buy: () => {
        setAdFree(true);
        setNotice('Preview only: nothing was charged. Ads are now hidden.');
      },
      restore: () => setNotice('Preview only: restoring works in the store build.'),
      roundFinished: () => {
        rounds.current.sinceAd++;
      },
      showAdIfDue: (then) => {
        const now = Date.now();
        if (!shouldShowAd({ adFree, roundsSinceAd: rounds.current.sinceAd, lastAdAt: rounds.current.lastAdAt, now })) return then();
        rounds.current = { sinceAd: 0, lastAdAt: now };
        setAd({ then });
      },
      openPrivacyOptions: null,
    }),
    [adFree, notice],
  );
  const close = () => {
    setAd(null);
    ad?.then();
  };
  return (
    <MonetizationContext.Provider value={value}>
      {children}
      {ad ? (
        <View style={[StyleSheet.absoluteFill, styles.full]} onStartShouldSetResponder={() => true} onResponderRelease={close}>
          <Text style={styles.big}>Full-screen ad goes here</Text>
          <Text style={styles.small}>Shown after every third round. Tap to close.</Text>
        </View>
      ) : null}
    </MonetizationContext.Provider>
  );
}

export function PreviewAdBanner() {
  const { adFree } = useMonetization();
  if (adFree) return null;
  return (
    <BannerFrame>
      <View style={styles.banner}>
        <Text style={styles.small}>Ad banner goes here (preview)</Text>
      </View>
    </BannerFrame>
  );
}

const styles = StyleSheet.create({
  banner: { height: 50, backgroundColor: '#E4E2EA', alignItems: 'center', justifyContent: 'center' },
  full: { backgroundColor: '#E4E2EA', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  big: { fontFamily: BODY, fontSize: 22, color: INK, textAlign: 'center' },
  small: { fontFamily: BODY, fontSize: 14, color: '#4A4756', textAlign: 'center' },
});
