import { useEffect, type ReactNode } from 'react';

import { Loading } from '../../../components/Loading';
import { common } from '../../../styles/common';
import { useDrawer } from '../../cash-session/hooks/useDrawer';
import CashSession from '../../cash-session/pages/CashSession';
import { useCart } from '../stores/cart-context';

/** Shows its children only when this device may sell; otherwise the drawer status with its open button. */
export function DrawerGate({ children }: { children: ReactNode }) {
  // Re-checked on every return to the screen: a drawer can be closed from the web.
  const { drawer, error, reload } = useDrawer();
  const { setDrawer } = useCart();

  useEffect(() => {
    setDrawer({ canSell: !!drawer?.canSell, walletId: drawer?.drawerId || undefined });
  }, [drawer]);

  if (!drawer && !error) return <Loading style={[common.screen, common.center]} />;
  if (drawer?.canSell) return <>{children}</>;
  return <CashSession inTab onChange={(next) => next.canSell && reload()} />;
}
