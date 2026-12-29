import { ErrorCode, getAvailablePurchases, useIAP, type Purchase } from 'expo-iap';
import { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  BannerAd,
  BannerAdSize,
  MaxAdContentRating,
  TestIds,
  useInterstitialAd,
} from 'react-native-google-mobile-ads';
import { createAdPause } from './adPause';
import { BannerFrame } from './BannerFrame';
import { liveUnit } from './config';
import { MonetizationContext, useMonetization, type Monetization } from './context';
import { REMOVE_ADS_SKU, shouldShowAd, unlocksAdFree } from './policy';
import { loadAdFree, saveAdFree } from './storage';

/** Consent first, then tracking permission on iOS, then the ad SDK. Returns whether ads may load. */
async function startAds(): Promise<{ canRequest: boolean; privacyOptions: boolean }> {
  // gatherConsent rejects when offline; earlier consent may still allow ads.
  const info = await AdsConsent.gatherConsent().catch(() => AdsConsent.getConsentInfo());
  if (info.canRequestAds) {
    if (Platform.OS === 'ios') {
      const { status } = await getTrackingPermissionsAsync();
      if (status === 'undetermined') await requestTrackingPermissionsAsync();
    }
    await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.G });
    await mobileAds().initialize();
  }
  return {
    canRequest: info.canRequestAds,
    privacyOptions: info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  };
}

const AdsOnContext = createContext(false);

export function NativeMonetizationProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [adFree, setAdFree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [adsOn, setAdsOn] = useState(false);
  const [privacyOptions, setPrivacyOptions] = useState(false);
  const rounds = useRef({ sinceAd: 0, lastAdAt: 0 });
  const [pause] = useState(() => createAdPause());

  const unlock = useCallback(async () => {
    await saveAdFree();
    setAdFree(true);
  }, []);

  useEffect(() => {
    loadAdFree().then((saved) => {
      if (saved) setAdFree(true);
      setReady(true);
    });
  }, []);

  const handlePurchase = async (purchase: Purchase) => {
    setBusy(false);
    if (purchase.productId !== REMOVE_ADS_SKU) return;
    if (!unlocksAdFree(purchase)) {
      setNotice('Your payment is still being processed. Ads go away as soon as it clears.');
      return;
    }
    await unlock();
    setNotice('Thank you! Ads are gone for good.');
    // Google refunds purchases that are not acknowledged within three days.
    await finishTransaction({ purchase, isConsumable: false }).catch(() => {});
  };

  const { connected, products, fetchProducts, requestPurchase, restorePurchases, finishTransaction } = useIAP({
    onPurchaseSuccess: (purchase) => void handlePurchase(purchase),
    onPurchaseError: (error) => {
      setBusy(false);
      if (error.code !== ErrorCode.UserCancelled) setNotice('The purchase did not go through. You have not been charged.');
    },
  });

  /** Unlocks if the store account already owns it. Never locks again: an empty answer can just mean signed out. */
  const checkOwned = useCallback(async (): Promise<boolean> => {
    const owned = (await getAvailablePurchases()).filter(unlocksAdFree);
    if (!owned.length) return false;
    await unlock();
    for (const purchase of owned) await finishTransaction({ purchase, isConsumable: false }).catch(() => {});
    return true;
  }, [finishTransaction, unlock]);

  useEffect(() => {
    if (!connected) return;
    fetchProducts({ skus: [REMOVE_ADS_SKU], type: 'in-app' }).catch(() => {});
    // Runs after the store answers, never synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    checkOwned().catch(() => {});
  }, [connected, fetchProducts, checkOwned]);

  useEffect(() => {
    if (!ready || adFree) return;
    let alive = true;
    startAds()
      .then((r) => {
        if (!alive) return;
        setAdsOn(r.canRequest);
        setPrivacyOptions(r.privacyOptions);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready, adFree]);

  const interstitial = useInterstitialAd({
    adUnitId: liveUnit('interstitial') ?? (__DEV__ ? TestIds.INTERSTITIAL : null),
    autoLoad: adsOn && !adFree,
  });
  const { status, load, show } = interstitial;
  useEffect(() => {
    if (status === 'showing') pause.opened();
    else if (status === 'closed' || status === 'error') pause.end();
  }, [status, pause]);
  useEffect(() => {
    if (status === 'closed' && adsOn && !adFree) load();
  }, [status, load, adsOn, adFree]);

  const product = products.find((p) => p.id === REMOVE_ADS_SKU);
  const value = useMemo<Monetization>(
    () => ({
      ready,
      adFree,
      price: product?.displayPrice ?? null,
      busy,
      notice,
      buy: () => {
        if (!product) {
          setNotice('The store is not reachable right now. Please try again later.');
          return;
        }
        setNotice(null);
        setBusy(true);
        // The result arrives through onPurchaseSuccess or onPurchaseError.
        requestPurchase({ type: 'in-app', request: { apple: { sku: REMOVE_ADS_SKU }, google: { skus: [REMOVE_ADS_SKU] } } }).catch(() => setBusy(false));
      },
      restore: () => {
        setBusy(true);
        setNotice(null);
        restorePurchases()
          .then(checkOwned)
          .then((found) => setNotice(found ? 'Purchase restored. Ads are gone.' : 'No earlier purchase was found on this store account.'))
          .catch(() => setNotice('Could not reach the store. Please try again later.'))
          .finally(() => setBusy(false));
      },
      roundFinished: () => {
        rounds.current.sinceAd++;
      },
      showAdIfDue: (then) => {
        const now = Date.now();
        const { sinceAd, lastAdAt } = rounds.current;
        if (!shouldShowAd({ adFree, roundsSinceAd: sinceAd, lastAdAt, now })) return then();
        if (status === 'loaded') {
          rounds.current = { sinceAd: 0, lastAdAt: now };
          pause.start(then);
          show();
          return;
        }
        if (status === 'no-fill' || status === 'error') load();
        then();
      },
      openPrivacyOptions: privacyOptions ? () => void AdsConsent.showPrivacyOptionsForm().catch(() => {}) : null,
    }),
    [ready, adFree, product, busy, notice, status, show, load, pause, privacyOptions, requestPurchase, restorePurchases, checkOwned],
  );

  return (
    <MonetizationContext.Provider value={value}>
      <AdsOnContext.Provider value={adsOn}>{children}</AdsOnContext.Provider>
    </MonetizationContext.Provider>
  );
}

export function NativeAdBanner() {
  const { ready, adFree } = useMonetization();
  const adsOn = useContext(AdsOnContext);
  const unit = liveUnit('banner') ?? (__DEV__ ? TestIds.BANNER : null);
  if (!ready || adFree || !adsOn || !unit) return null;
  return (
    <BannerFrame>
      <View style={{ alignItems: 'center' }}>
        <BannerAd unitId={unit} size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER} maxHeight={90} />
      </View>
    </BannerFrame>
  );
}
