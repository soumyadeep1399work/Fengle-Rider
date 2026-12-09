import { useCallback, useEffect, useState } from 'react';
import { fetchTargets } from '../api/targets';
import { RiderTarget } from '../types';

/**
 * The rider's target bonuses with their progress. `reloadKey` is anything that should trigger a fresh read, such as the number of
 * completed deliveries: a delivery is what moves the progress (and can pay the bonus). A failed read just leaves the last list.
 */
export function useTargets(reloadKey: unknown) {
  const [targets, setTargets] = useState<RiderTarget[]>([]);

  const load = useCallback(async () => {
    try {
      setTargets(await fetchTargets());
    } catch {
      // An older server has no targets route, or the network dropped: show nothing new rather than an error on Home.
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  return { targets, load };
}
