import { Text } from 'react-native';

import { Button } from '../../../components/Button';
import { showConfirm } from '../../../components/ConfirmDialog';
import { ErrorText } from '../../../components/ErrorText';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { useCart } from '../stores/cart-context';

/** A sale whose outcome is unknown: the only ways out are resending it or letting it go. */
export function PendingSale({ busy, error, onRetry }: { busy: boolean; error: string; onRetry: () => void }) {
  const { discardPending } = useCart();
  const giveUp = () =>
    showConfirm({
      title: 'Lepas pembayaran ini?',
      message: 'Cek dulu di web apakah transaksinya sudah tercatat, supaya tidak tercatat dua kali.',
      cancelText: 'Kembali',
      confirmText: 'Lepas',
      tone: 'danger',
      onConfirm: discardPending,
    });

  return (
    <Screen title="Pengiriman belum pasti">
      <Text style={common.message}>
        Jawaban server tidak diterima. Tekan "Coba lagi": transaksi tidak akan tercatat dua kali.
      </Text>
      {!!error && <ErrorText>{error}</ErrorText>}
      <Button title={busy ? 'Mengirim...' : 'Coba lagi'} disabled={busy} onPress={onRetry} />
      <Button title="Lepas" variant="danger" disabled={busy} onPress={giveUp} />
    </Screen>
  );
}
