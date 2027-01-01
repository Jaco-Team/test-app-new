export function waitForYMapsReady({
  timeoutMs = 12000,
  pollIntervalMs = 250,
} = {}) {
  if (typeof window === 'undefined') return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    let pollTimer: number | null = null;
    let finished = false;
    const finish = (ready: boolean) => {
      if (finished) return;
      finished = true;
      if (pollTimer != null) window.clearTimeout(pollTimer);
      window.clearTimeout(deadlineTimer);
      resolve(ready);
    };
    // Один срок ожидания: появление ymaps и вызов его ready callback.
    const deadlineTimer = window.setTimeout(
      () => finish(false),
      Math.max(0, timeoutMs)
    );
    const tick = () => {
      if (window.__JACO_YMAPS_FAILED) {
        finish(false);
        return;
      }
      if (window.ymaps && typeof window.ymaps.ready === 'function') {
        try {
          window.ymaps.ready(
            () => finish(true),
            () => finish(false)
          );
        } catch {
          finish(false);
        }
        return;
      }
      pollTimer = window.setTimeout(tick, Math.max(1, pollIntervalMs));
    };
    tick();
  });
}
