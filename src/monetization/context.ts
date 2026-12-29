import { createContext, useContext } from 'react';

export interface Monetization {
  /** False until the saved purchase has been read, so paying players never see an ad flash by. */
  ready: boolean;
  adFree: boolean;
  /** Localised price from the store, or null while unknown. */
  price: string | null;
  busy: boolean;
  /** Last thing worth telling the player about their purchase. */
  notice: string | null;
  buy: () => void;
  restore: () => void;
  /** Counts a finished round towards the next full-screen ad. */
  roundFinished: () => void;
  /**
   * Call at a natural pause. Shows a full-screen ad only when one is due and loaded.
   * `then` runs once the ad has closed, or straight away when there is none.
   */
  showAdIfDue: (then: () => void) => void;
  /** Present only where the law requires a way to change ad consent. */
  openPrivacyOptions: (() => void) | null;
}

export const MonetizationContext = createContext<Monetization | null>(null);

export function useMonetization(): Monetization {
  const value = useContext(MonetizationContext);
  if (!value) throw new Error('useMonetization must be used inside MonetizationProvider');
  return value;
}
