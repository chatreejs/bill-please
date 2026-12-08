import { useEffect, useState } from 'react';

import { getApiHeartbeatUrl } from '@utils';

const INTERVAL_MS = 5_000;
const TIMEOUT_MS = 3_000;

export interface ApiHeartbeat {
  /** The URL the hook calls, or undefined when the API URL is not set */
  url?: string;
  /** Undefined until the first answer, then whether the last call got a 2xx */
  isAlive?: boolean;
  /** How long the last call took */
  latencyMs?: number;
  /** When the last call ended */
  checkedAt?: Date;
  /** Counts the answers, so a component can blink on each one */
  beats: number;
}

/**
 * Calls GET /livez on bill-please-api right away and then every 5 seconds,
 * while `enabled` is true. A call that takes over 3 seconds counts as down.
 */
const useApiHeartbeat = (enabled: boolean): ApiHeartbeat => {
  const url = getApiHeartbeatUrl();
  const [state, setState] = useState<ApiHeartbeat>({ url, beats: 0 });

  useEffect(() => {
    if (!enabled || !url) return;
    let controller: AbortController | undefined;

    const beat = async () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const timer = setTimeout(() => current.abort(), TIMEOUT_MS);
      const start = performance.now();
      let isAlive = false;
      try {
        const response = await fetch(url, {
          cache: 'no-store',
          signal: current.signal,
        });
        isAlive = response.ok;
      } catch {
        // A network error or the timeout means the API is down
      } finally {
        clearTimeout(timer);
      }
      // Drop the answer when the modal has closed or a newer call has started
      if (controller !== current) return;
      setState((prev) => ({
        url,
        isAlive,
        latencyMs: Math.round(performance.now() - start),
        checkedAt: new Date(),
        beats: prev.beats + 1,
      }));
    };

    void beat();
    const interval = setInterval(() => void beat(), INTERVAL_MS);
    return () => {
      clearInterval(interval);
      controller?.abort();
      controller = undefined;
    };
  }, [enabled, url]);

  return state;
};

export default useApiHeartbeat;
