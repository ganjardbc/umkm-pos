import AsyncStorage from '@react-native-async-storage/async-storage';

import type { useAuth } from '../../../helpers/auth';
import { ApiError } from '../../../services/api';
import { drawerState, type Active } from '../helpers/drawer';

type Request = ReturnType<typeof useAuth>['request'];

// The drawer this device uses, remembered per outlet.
const key = (outletId: string) => `APP_CASH_DRAWER_${outletId}`;

export const saveDrawer = (outletId: string, walletId: string) => AsyncStorage.setItem(key(outletId), walletId);

/** The one call to `/active`: every screen sees the same drawer and session. */
export async function loadDrawer(request: Request, outletId: string): Promise<ReturnType<typeof drawerState>> {
  const saved = (await AsyncStorage.getItem(key(outletId))) ?? '';
  try {
    const query = saved ? `?wallet_id=${saved}` : '';
    return drawerState(await request<Active>(`/cash-sessions/outlet/${outletId}/active${query}`), saved);
  } catch (e) {
    // The remembered drawer is gone or deactivated: forget it and ask again.
    if (!saved || !(e instanceof ApiError) || e.status !== 400) throw e;
    await AsyncStorage.removeItem(key(outletId));
    return loadDrawer(request, outletId);
  }
}
