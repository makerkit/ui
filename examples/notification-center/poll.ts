// Install once in the authenticated app shell, outside any transient overlay.
// Replace the owner on scope changes and call refresh after a confirmed mutation.
export function watchUnread(
  fetchCount: (signal: AbortSignal) => Promise<number>,
  publish: (count: number | null) => void,
  visibility: Pick<
    Document,
    'hidden' | 'addEventListener' | 'removeEventListener'
  > = document,
) {
  let nextPoll = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: AbortController | undefined;
  let stopped = false;
  let invalidated = false;

  function schedule() {
    clearTimeout(timer);
    if (stopped || visibility.hidden || active) return;

    timer = setTimeout(
      () => void poll(),
      invalidated ? 0 : Math.max(0, nextPoll - Date.now()),
    );
  }

  async function poll() {
    if (stopped || visibility.hidden || active) return;
    invalidated = false;
    nextPoll = Date.now() + 60_000;
    active = new AbortController();

    try {
      const count = await fetchCount(active.signal);
      if (!stopped && !invalidated && !visibility.hidden) publish(count);
    } catch {
      if (!stopped && !invalidated && !visibility.hidden) publish(null);
    } finally {
      active = undefined;
      schedule();
    }
  }

  visibility.addEventListener('visibilitychange', schedule);
  schedule();

  return {
    refresh() {
      invalidated = true;
      schedule();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      active?.abort();
      visibility.removeEventListener('visibilitychange', schedule);
    },
  };
}
