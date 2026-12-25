import { useAuth } from '../../../helpers/auth';
import { EmptyState } from '../../../components/EmptyState';
import { ProductList } from '../components/ProductList';
import { ShiftGate } from '../components/ShiftGate';
import { Screen } from '../../../components/Screen';
import { PRODUCT_READ, SELL } from '../services/rbac';

export default function Cashier() {
  const { outlet } = useAuth();

  if (!outlet) return null;
  const canSell = [SELL, PRODUCT_READ].every((code) => outlet.permissions.includes(code));

  return (
    <>
      {canSell ? (
        <ShiftGate key={outlet.id}>
          <ProductList />
        </ShiftGate>
      ) : (
        <Screen title="Kasir">
          <EmptyState icon="desktop" title="Tidak bisa berjualan" description="Akunmu tidak punya izin berjualan di outlet ini." />
        </Screen>
      )}
    </>
  );
}
