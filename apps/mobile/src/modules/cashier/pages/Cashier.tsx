import { Text } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { ProductList } from '../components/ProductList';
import { ShiftGate } from '../components/ShiftGate';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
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
          <Text style={common.message}>Akunmu tidak punya izin berjualan di outlet ini.</Text>
        </Screen>
      )}
    </>
  );
}
