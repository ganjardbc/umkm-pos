import { useState } from 'react';

import { ErrorText } from '../../../components/ErrorText';
import { rupiah } from '../../../helpers/format';
import { Button } from '../../../components/Button';
import { Screen } from '../../../components/Screen';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { PaymentForm } from '../components/PaymentForm';
import { PendingSale } from '../components/PendingSale';
import * as cart from '../helpers/cart';
import { useCheckout } from '../hooks/useCheckout';
import { DISCOUNT } from '../services/rbac';
import { useCart } from '../stores/cart-context';

export default function Payment() {
  const { outlet } = useAuth();
  const { lines, discount, pending, drawer, setDiscount } = useCart();
  const { busy, error, pay } = useCheckout();
  const [method, setMethod] = useState<cart.PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [isOffline, setIsOffline] = useState(true);
  const canDiscount = !!outlet?.permissions.includes(DISCOUNT);

  const sums = cart.totals(lines, canDiscount ? discount : null);
  const received = toNumber(cash);
  const short = method === 'cash' && received < sums.total;

  // The stored payload is resent; the arguments are ignored.
  if (pending) {
    return (
      <>
        <PendingSale busy={busy} error={error} onRetry={() => pay(method, received)} />
        <LoadingOverlay visible={busy} />
      </>
    );
  }

  return (
    <>
      <Screen
        title="Pembayaran"
        footer={
          <>
            {!drawer.canSell && <ErrorText>Kasir belum siap. Kembali ke layar sebelumnya.</ErrorText>}
            {!!error && <ErrorText assertive>{error}</ErrorText>}
            <Button
              title={busy ? 'Memproses...' : `Bayar Sekarang · ${rupiah(sums.total)}`}
              disabled={busy || !lines.length || !drawer.canSell || short}
              onPress={() => pay(method, received, isOffline)}
            />
          </>
        }
      >
        <PaymentForm
          method={method}
          setMethod={setMethod}
          cash={cash}
          setCash={setCash}
          canDiscount={canDiscount}
          discount={discount}
          setDiscount={setDiscount}
          sums={sums}
          isOffline={isOffline}
          setIsOffline={setIsOffline}
        />
      </Screen>
      <LoadingOverlay visible={busy} />
    </>
  );
}
