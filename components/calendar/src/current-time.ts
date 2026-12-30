'use client';
import { useEffect, useState } from 'react';

// Standalone controls need to follow the clock too. An explicit instant (or
// the parent calendar's clock) takes precedence and needs no second timer.
export function useCurrentTime(supplied?: string) {
  const [tick, setTick] = useState(() => new Date().toISOString());

  useEffect(() => {
    if (supplied !== undefined) {
      return;
    }

    const refresh = () => setTick(new Date().toISOString());
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [supplied]);

  return supplied ?? tick;
}
