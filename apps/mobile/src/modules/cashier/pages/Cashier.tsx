import { useAuth } from '../../../helpers/auth';
import { EmptyState } from '../../../components/EmptyState';
import { ProductList } from '../components/ProductList';
import { DrawerGate } from '../components/DrawerGate';
import CashSession from '../../cash-session/pages/CashSession';
import { CASH_SESSION_READ } from '../../cash-session/services/rbac';
import { Screen } from '../../../components/Screen';
import { PRODUCT_READ, SELL } from '../services/rbac';

export default function Cashier() {
  const { outlet } = useAuth();

  if (!outlet) return null;
  const canSell = [SELL, PRODUCT_READ].every((code) => outlet.permissions.includes(code));

  return (
    <>
      {canSell ? (
        <DrawerGate key={outlet.id}>
          <ProductList />
        </DrawerGate>
      ) : outlet.permissions.includes(CASH_SESSION_READ) ? (
        // No selling, but the drawer is still theirs to look after.
        <CashSession key={outlet.id} inTab />
      ) : (
        <Screen title="Kasir">
          <EmptyState icon="desktop" title="Tidak bisa berjualan" description="Akunmu tidak punya izin berjualan di outlet ini." />
        </Screen>
      )}
    </>
  );
}
