import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { money } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { PaymentForm } from '../../cashier/components/PaymentForm';
import { type PaymentMethod } from '../../cashier/helpers/cart';
import { DrawerSelect } from '../../cash-session/components/DrawerSelect';
import { useDrawer } from '../../cash-session/hooks/useDrawer';

/** Pays an unpaid order; shared by the transaction list and its detail page. */
export function PayOrderSheet(props: {
  sale: { id: string; total_amount?: string | number | null; is_offline?: boolean };
  onClose: () => void;
  /** After every attempt, paid or not: paying is not safe to repeat, so reload from the server. */
  onSettled: (paid: boolean) => void;
}) {
  const { sale } = props;
  const { request } = useAuth();
  const { drawer, error: drawerError, choose } = useDrawer();
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  // Paying overwrites the mark, so start from what the order already has.
  const [isOffline, setIsOffline] = useState(!!sale.is_offline);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const total = Number(sale.total_amount ?? 0);

  const pay = async () => {
    setBusy(true);
    setError('');
    let paid = false;
    try {
      const received = toNumber(cash);
      await request(`/transactions/${sale.id}/pay`, {
        method: 'PATCH',
        body: {
          payment_method: method,
          is_offline: isOffline,
          // The API picks the open session; with several drawers it needs to know which.
          ...(drawer?.drawerId && { cash_wallet_id: drawer.drawerId }),
          ...(method === 'cash' && { cash_received: received, change_amount: money(received - total) }),
        },
      });
      paid = true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
    props.onSettled(paid);
  };

  return (
    <Sheet
      title="Bayar Pesanan"
      subtitle={`#${sale.id.slice(0, 8).toUpperCase()}`}
      busy={busy}
      busyLabel="Memproses..."
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button
            title={busy ? 'Memproses...' : 'Konfirmasi Bayar'}
            disabled={busy || (!drawer && !drawerError) || !!drawer?.needsDrawer || (method === 'cash' && toNumber(cash) < total)}
            onPress={pay}
            style={styles.flexBtn}
          />
        </View>
      }
    >
      {!!error && <ErrorText assertive>{error}</ErrorText>}
      {drawer && <DrawerSelect drawer={drawer} onChange={choose} />}
      <PaymentForm
        method={method}
        setMethod={setMethod}
        cash={cash}
        setCash={setCash}
        canDiscount={false}
        discount={null}
        setDiscount={() => {}}
        sums={{ subtotal: total, discount: 0, total }}
        isOffline={isOffline}
        setIsOffline={setIsOffline}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
