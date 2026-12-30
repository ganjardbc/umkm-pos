import { router } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Icon } from '../../../components/Icon';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { font, radius, tags } from '../../../styles/theme';
import { isPrinterConnected, print } from '../../printer/utils/ble';
import { PRINT } from '../services/rbac';
import { receiptBytes, receiptText, type Header, type Sale } from '../utils/receipt';

/** `printOnly`: just the print button, for a list card or detail footer. */
export function ReceiptActions({ sale, header, printOnly, disabled }: { sale: Sale; header: Header; printOnly?: boolean; disabled?: boolean }) {
  const { outlet } = useAuth();
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const canPrint = !!outlet?.permissions.includes(PRINT);

  // The sale is already recorded: a printing problem is only ever a printing problem.
  const printReceipt = async () => {
    if (!isPrinterConnected()) return router.push('/printer');
    setBusy(true);
    try {
      await print(receiptBytes(sale, header));
      setStatus({ text: 'Struk terkirim ke printer.', ok: true });
    } catch (e) {
      setStatus({ text: `Gagal mencetak (transaksi tetap tersimpan): ${e instanceof Error ? e.message : e}`, ok: false });
    } finally {
      setBusy(false);
    }
  };

  if (printOnly) {
    return (
      <>
        {!!status && <Text accessibilityLiveRegion="polite" style={common.message}>{status.text}</Text>}
        {canPrint && <Button title={busy ? 'Mencetak...' : 'Cetak Struk'} icon="print" variant="outline" disabled={busy || disabled} onPress={printReceipt} />}
      </>
    );
  }

  return (
    <View style={styles.wrap}>
      {!!status && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.statusPill, { backgroundColor: status.ok ? tags.success.bg : tags.danger.bg }]}
        >
          <Icon name={status.ok ? 'check' : 'warning'} size={13} color={status.ok ? tags.success.fg : tags.danger.fg} />
          <Text style={[styles.statusText, { color: status.ok ? tags.success.fg : tags.danger.fg }]}>{status.text}</Text>
        </View>
      )}
      <View style={styles.row}>
        {canPrint && (
          <Button
            title={busy ? 'Mencetak...' : 'Cetak Struk'}
            icon="print"
            variant="outline"
            disabled={busy || disabled}
            onPress={printReceipt}
            style={styles.flexBtn}
          />
        )}
        <Button
          title="Bagikan"
          icon="share"
          variant="secondary"
          onPress={() => Share.share({ message: receiptText(sale, header) })}
          style={styles.flexBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  statusText: { flex: 1, fontSize: font.caption, fontWeight: '600', lineHeight: 17 },
  row: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
