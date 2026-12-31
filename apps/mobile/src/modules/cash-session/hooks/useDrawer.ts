import { useCallback, useRef, useState } from 'react';

import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import type { DrawerState } from '../helpers/drawer';
import { loadDrawer, saveDrawer } from '../services/api';

/** This device's drawer at the active outlet, reloaded on every return to the screen. */
export function useDrawer() {
  const { outlet, request } = useAuth();
  const [data, setData] = useState<(DrawerState & { outletId: string }) | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const reload = async () => {
    if (!outlet) return;
    const ticket = ++latest.current;
    setError('');
    try {
      const next = await loadDrawer(request, outlet.id);
      if (ticket === latest.current) setData({ ...next, outletId: outlet.id });
    } catch (e) {
      if (ticket !== latest.current) return;
      setData(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [outlet?.id]),
  );

  return {
    // Another outlet's answer is not this outlet's drawer.
    drawer: data && data.outletId === outlet?.id ? data : null,
    error,
    reload,
    choose: async (walletId: string) => {
      if (!outlet) return;
      await saveDrawer(outlet.id, walletId);
      setData(null);
      await reload();
    },
  };
}
