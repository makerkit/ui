import { expect, it, vi } from 'vite-plus/test';

import { watchUnread } from '../../../examples/notification-center/poll';
it('polls once per visible minute, coalesces actions and rejects stale counts on disposal', async () => {
  vi.useFakeTimers();
  const tab = Object.assign(new EventTarget(), { hidden: false });

  let finish = (value: number) => {
    void value;
  };

  const fetch = vi.fn(
    () =>
      new Promise<number>((resolve) => {
        finish = resolve;
      }),
  );

  const update = vi.fn();
  const poll = watchUnread(fetch, update, tab);

  try {
    await vi.advanceTimersByTimeAsync(120000);
    expect(fetch).toHaveBeenCalledTimes(1);
    poll.refresh();
    poll.refresh();
    finish(10);
    await vi.advanceTimersByTimeAsync(5);
    expect(update).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(2);
    finish(8);
    await vi.advanceTimersByTimeAsync(59000);
    expect(update).toHaveBeenCalledWith(8);
    expect(fetch).toHaveBeenCalledTimes(2);
    tab.hidden = true;
    tab.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(100000);
    expect(fetch).toHaveBeenCalledTimes(2);
    tab.hidden = false;
    tab.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(3);
    poll.stop();
    finish(7);
    await vi.advanceTimersByTimeAsync(120000);
    expect(update).toHaveBeenCalledTimes(1);
  } finally {
    poll.stop();
    vi.useRealTimers();
  }
});
