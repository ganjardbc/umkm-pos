import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, Text } from 'react-native';

import { useAuth } from '../lib/auth';
import { rupiah } from '../lib/cart';
import { useCart } from '../lib/cart-context';
import { isPrinterConnected, print } from '../printer/ble';
import { receiptBytes, receiptText } from '../printer/receipt';
import { Button, styles } from '../ui';

export default function Receipt() {
  const { session, outlet } = useAuth();
  const { lastSale, expectedTotal } = useCart();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  if (!lastSale || !session || !outlet) return null;

  const header = { outlet: outlet.name, cashier: session.userName };
  const text = receiptText(lastSale, header);

  // The sale is already recorded: a printing problem is only ever a printing problem.
  const printReceipt = async () => {
    if (!isPrinterConnected()) return router.push('/printer');
    setBusy(true);
    try {
      await print(receiptBytes(lastSale, header));
      setStatus('Terkirim ke printer.');
    } catch (e) {
      setStatus(`Gagal mencetak (transaksi tetap tersimpan): ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.screen, { flex: 0, flexGrow: 1 }]}>
      <Text accessibilityRole="header" style={styles.title}>Transaksi berhasil</Text>
      <Text style={styles.title}>{rupiah(lastSale.total_amount)}</Text>
      {expectedTotal !== null && (
        <Text accessibilityLiveRegion="assertive" style={styles.error}>
          Harga berubah: keranjang menampilkan {rupiah(expectedTotal)}. Tagih sesuai total di struk ini.
        </Text>
      )}
      {lastSale.payment_method === 'cash' && (
        <Text style={styles.title}>Kembalian {rupiah(lastSale.change_amount ?? 0)}</Text>
      )}
      <Text style={{ fontFamily: 'Courier' }}>{text}</Text>
      {!!status && <Text accessibilityLiveRegion="polite" style={styles.message}>{status}</Text>}
      {outlet.permissions.includes('transaction.print') && (
        <Button title="Cetak struk" disabled={busy} onPress={printReceipt} />
      )}
      <Button title="Bagikan" onPress={() => Share.share({ message: text })} />
      <Button title="Transaksi baru" onPress={() => router.dismissTo('/cashier')} />
    </ScrollView>
  );
}
