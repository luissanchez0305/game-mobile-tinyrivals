/** How long to wait for a requested ad to appear before the game goes on without it. */
export const AD_OPEN_TIMEOUT_MS = 3000;

/**
 * Holds the game while a full-screen ad is up. `start` runs `then` exactly once: when the ad closes or fails,
 * or when it never opens. Once the ad is open there is no time limit, so nothing starts behind it.
 */
export function createAdPause(timeout = AD_OPEN_TIMEOUT_MS) {
  let resume: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const end = () => {
    clearTimeout(timer);
    const then = resume;
    resume = null;
    then?.();
  };
  return {
    start(then: () => void) {
      end();
      resume = then;
      timer = setTimeout(end, timeout);
    },
    opened: () => clearTimeout(timer),
    end,
  };
}
