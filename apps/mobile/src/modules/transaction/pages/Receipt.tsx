import { router } from 'expo-router';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { rupiah } from '../../../helpers/format';
import { useAuth } from '../../../helpers/auth';
import { useCart } from '../../cashier/stores/cart-context';
import { receiptText } from '../utils/receipt';
import { ReceiptActions } from '../components/ReceiptActions';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';

export default function Receipt() {
  const { session, outlet } = useAuth();
  const { lastSale, expectedTotal } = useCart();
  if (!lastSale || !session || !outlet) return null;

  const header = { outlet: outlet.name, cashier: session.userName };

  return (
    <Screen
      title="Transaksi berhasil"
      footer={<Button title="Transaksi baru" onPress={() => router.dismissTo('/cashier')} />}
    >
      <Text style={common.title}>{rupiah(lastSale.total_amount)}</Text>
      {expectedTotal !== null && (
        <ErrorText assertive>
          Harga berubah: keranjang menampilkan {rupiah(expectedTotal)}. Tagih sesuai total di struk ini.
        </ErrorText>
      )}
      {lastSale.payment_method === 'cash' && (
        <Text style={common.title}>Kembalian {rupiah(lastSale.change_amount ?? 0)}</Text>
      )}
      <Card>
        <Text style={{ fontFamily: 'Courier' }}>{receiptText(lastSale, header)}</Text>
      </Card>
      <ReceiptActions sale={lastSale} header={header} />
    </Screen>
  );
}
