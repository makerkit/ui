import type { AgentEvent } from './session';

export interface AgentStreamOptions<T> {
  source: AsyncIterable<AgentEvent<T>>;
  /** Resolve after accepting an event. There is no read-ahead. Use the same signal for in-flight side effects. */
  dispatch: (event: AgentEvent<T>) => void | Promise<void>;
  signal?: AbortSignal;
  /** Optionally end this subscription after a checkpoint. Resume from the reducer cursor. */
  pauseWhen?: (event: AgentEvent<T>) => boolean;
}

export type AgentStreamResult = 'closed' | 'paused' | 'aborted';

const stopped = Symbol('stopped');

/** Race only the current operation and release its abort listener on settlement. */
function interruptible<T>(
  work: () => T | Promise<T>,
  signal: AbortSignal,
): Promise<T | typeof stopped> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      resolve(stopped);
      return;
    }

    function abort() {
      resolve(stopped);
    }

    signal.addEventListener('abort', abort, { once: true });

    try {
      void Promise.resolve(work()).then(
        (item) => {
          signal.removeEventListener('abort', abort);
          resolve(item);
        },
        (error) => {
          signal.removeEventListener('abort', abort);
          reject(error);
        },
      );
    } catch (error) {
      signal.removeEventListener('abort', abort);
      reject(error);
    }
  });
}

/**
 * Consume an application-provided event stream. Closing the subscription is local:
 * cancel provider work separately and reduce its confirmed cancellation event.
 * Network and dispatch errors propagate for caller-owned retry and recovery.
 */
export async function consumeAgentStream<T>({
  source,
  dispatch,
  signal,
  pauseWhen,
}: AgentStreamOptions<T>): Promise<AgentStreamResult> {
  if (signal?.aborted) {
    return 'aborted';
  }

  const iterator = source[Symbol.asyncIterator]();
  let closed = false;
  let failed = false;

  try {
    while (true) {
      const item = signal
        ? await interruptible(() => iterator.next(), signal)
        : await iterator.next();

      if (item === stopped || signal?.aborted) {
        return 'aborted';
      }

      if (item.done) {
        closed = true;
        return 'closed';
      }

      if (signal) {
        await interruptible(() => dispatch(item.value), signal);
      } else {
        await dispatch(item.value);
      }

      if (signal?.aborted) {
        return 'aborted';
      }

      if (pauseWhen?.(item.value)) {
        return 'paused';
      }
    }
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    if (!closed && iterator.return) {
      // A generator may have a blocked next() and defer return() indefinitely.
      // Let cancellation settle without allowing a late cleanup error to leak.
      const cleanup = Promise.resolve().then(() => iterator.return?.());

      if (signal?.aborted || failed) {
        void cleanup.catch(() => undefined);
      } else {
        await cleanup;
      }
    }
  }
}
