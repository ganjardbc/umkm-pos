import { router } from 'expo-router';
import { useState } from 'react';
import { Share, Text } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';
import { isPrinterConnected, print } from '../../printer/utils/ble';
import { PRINT } from '../services/rbac';
import { receiptBytes, receiptText, type Header, type Sale } from '../utils/receipt';

/** `printOnly`: the small print button of a list card. */
export function ReceiptActions({ sale, header, printOnly }: { sale: Sale; header: Header; printOnly?: boolean }) {
  const { outlet } = useAuth();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  // The sale is already recorded: a printing problem is only ever a printing problem.
  const printReceipt = async () => {
    if (!isPrinterConnected()) return router.push('/printer');
    setBusy(true);
    try {
      await print(receiptBytes(sale, header));
      setStatus('Terkirim ke printer.');
    } catch (e) {
      setStatus(`Gagal mencetak (transaksi tetap tersimpan): ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!!status && <Text accessibilityLiveRegion="polite" style={common.message}>{status}</Text>}
      {outlet?.permissions.includes(PRINT) && <Button small={printOnly} title={busy ? 'Mencetak...' : 'Cetak struk'} disabled={busy} onPress={printReceipt} />}
      {!printOnly && <Button title="Bagikan" variant="outline" onPress={() => Share.share({ message: receiptText(sale, header) })} />}
    </>
  );
}
