export const REMOVE_ADS_SKU = 'remove_ads';

/** Full-screen ads: only after every third finished round, and never twice within 90 seconds. */
export const ROUNDS_PER_AD = 3;
export const MIN_AD_GAP_MS = 90_000;

export function shouldShowAd(s: { adFree: boolean; roundsSinceAd: number; lastAdAt: number; now: number }): boolean {
  return !s.adFree && s.roundsSinceAd >= ROUNDS_PER_AD && s.now - s.lastAdAt >= MIN_AD_GAP_MS;
}

/** A purchase only counts once the store says it is paid. Slow card payments arrive as "pending". */
export function unlocksAdFree(p: { productId: string; purchaseState: string }): boolean {
  return p.productId === REMOVE_ADS_SKU && p.purchaseState === 'purchased';
}
