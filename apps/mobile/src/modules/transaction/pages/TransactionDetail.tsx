import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { showAlert } from '../../../components/ConfirmDialog';
import { ErrorText } from '../../../components/ErrorText';
import { money, rupiah } from '../../../helpers/format';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { PaymentForm } from '../../cashier/components/PaymentForm';
import { type PaymentMethod } from '../../cashier/helpers/cart';
import { SELL } from '../../cashier/services/rbac';
import { useCart } from '../../cashier/stores/cart-context';
import { CancelForm } from '../components/CancelForm';
import { ReceiptActions } from '../components/ReceiptActions';
import { canAddItems, canPay, nextStatus } from '../helpers/order';
import { CANCEL, PRINT, UPDATE_STATUS } from '../services/rbac';
import { STATUS } from '../services/status-labels';
import { PAYMENT_LABELS, type Sale } from '../utils/receipt';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Detail = Sale & {
  outlet_id: string;
  is_cancelled?: boolean;
  cancel_reason?: string | null;
  order_status?: string;
  cashier?: { name?: string } | null;
  store_tables?: { name: string } | null;
  customer_name_snapshot?: string | null;
};

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, outlet, request } = useAuth();
  const { lines, pending, addTo, setAddTo } = useCart();
  const [sale, setSale] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<'pay' | 'cancel' | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const load = async () => {
    setError('');
    try {
      setSale(await request<Detail>(`/transactions/${id}`));
    } catch (e) {
      setSale(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [id]),
  );

  // Pay and cancel are not safe to repeat: whatever happened, show what the server holds now.
  const act = async (send: () => Promise<unknown>) => {
    setBusy(true);
    setActionError('');
    try {
      await send();
      setPanel(null);
    } catch (e) {
      setActionError(`${e instanceof Error ? e.message : e} Status di layar ini sudah dimuat ulang.`);
    }
    await load();
    setBusy(false);
  };

  if (error) {
    return (
      <Screen title="Transaksi">
        <ErrorRetry message={error} onRetry={load} />
      </Screen>
    );
  }
  if (!sale) return <Screen title="Transaksi"><Loading /></Screen>;
  // Another outlet's order would be acted on with this outlet's permissions.
  if (sale.outlet_id !== outlet?.id) return <Screen title="Transaksi"><EmptyState icon="list" title="Transaksi milik outlet lain" description="Ganti outlet untuk membukanya." /></Screen>;

  // A form whose action already happened (lost response) gives way to the buttons again.
  const open = panel === 'pay' ? canPay(sale) : panel === 'cancel' ? !sale.is_cancelled : false;
  const total = Number(sale.total_amount);
  const next = nextStatus(sale);
  const header = { outlet: outlet.name, cashier: sale.cashier?.name ?? session?.userName ?? '-' };

  const payNow = () =>
    act(async () => {
      // Cash has to land in the open shift when the outlet uses shifts; the API checks it.
      const shiftId = await request<{ data: { id: string }[] }>(`/shifts?outlet_id=${outlet.id}&status=open&limit=1`)
        .then((page) => page.data[0]?.id)
        .catch(() => undefined);
      const received = toNumber(cash);
      await request(`/transactions/${sale.id}/pay`, {
        method: 'PATCH',
        body: {
          payment_method: method,
          is_offline: false,
          shift_id: shiftId,
          ...(method === 'cash' && { cash_received: received, change_amount: money(received - total) }),
        },
      });
    });

  const advance = () =>
    next && act(() => request(`/transactions/${sale.id}/status`, { method: 'PATCH', body: { order_status: next.status } }));

  const addItems = () => {
    if (pending || (lines.length && addTo?.id !== sale.id)) {
      return showAlert({
        title: 'Keranjang belum kosong',
        message: 'Selesaikan atau kosongkan keranjang dulu.',
        tone: 'warn',
      });
    }
    setAddTo({ id: sale.id, label: `#${sale.id.slice(0, 8).toUpperCase()}`, count: sale.transaction_items.length });
    router.dismissTo('/cashier');
  };

  return (
    <Screen
      title={`#${sale.id.slice(0, 8).toUpperCase()}`}
      // Hidden while paying or cancelling, so the form's own button is the only main one.
      footer={!open && !sale.is_cancelled && can(PRINT) ? <ReceiptActions printOnly sale={sale} header={header} /> : undefined}
    >
      <LoadingOverlay visible={busy} />
      <Card>
        <InfoRow label="Status" value={sale.is_cancelled ? 'Batal' : (STATUS[sale.order_status ?? ''] ?? '-')} />
        <InfoRow label="Pembayaran" value={PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method} />
        {sale.payment_method === 'cash' && <InfoRow label="Kembalian" value={rupiah(sale.change_amount ?? 0)} />}
        <InfoRow label="Tanggal" value={new Date(sale.created_at).toLocaleString('id-ID')} />
        <InfoRow label="Kasir" value={sale.cashier?.name ?? '-'} />
        {sale.store_tables && <InfoRow label="Meja" value={sale.store_tables.name} />}
        {!!sale.customer_name_snapshot && <InfoRow label="Pelanggan" value={sale.customer_name_snapshot} />}
        {!!sale.cancel_reason && <InfoRow label="Alasan batal" value={sale.cancel_reason} />}
      </Card>
      <Card>
        {sale.transaction_items.map((item, i) => (
          <View key={i} style={{ gap: 2 }}>
            <InfoRow label={`${item.qty}x ${item.product_name_snapshot}`} value={rupiah(item.subtotal)} labelStyle={common.message} />
            {!!item.options_snapshot?.length && <Text style={common.muted}>+ {item.options_snapshot.map((o) => o.name).join(', ')}</Text>}
            {!!item.customer_note && <Text style={common.muted}>Catatan: {item.customer_note}</Text>}
          </View>
        ))}
        <View style={common.divided}>
          <InfoRow label="Total" value={rupiah(total)} valueStyle={common.price} />
        </View>
      </Card>

      {!!actionError && <ErrorText assertive>{actionError}</ErrorText>}

      {open && panel === 'pay' && (
        <>
          <PaymentForm
            method={method}
            setMethod={setMethod}
            cash={cash}
            setCash={setCash}
            canDiscount={false}
            discount={null}
            setDiscount={() => {}}
            sums={{ subtotal: total, discount: 0, total }}
          />
          <Button title={busy ? 'Memproses...' : 'Konfirmasi bayar'} disabled={busy || (method === 'cash' && toNumber(cash) < total)} onPress={payNow} />
          <Button title="Tidak jadi" variant="text" onPress={() => setPanel(null)} />
        </>
      )}
      {open && panel === 'cancel' && (
        <CancelForm
          busy={busy}
          onClose={() => setPanel(null)}
          onSubmit={(body) => act(() => request(`/transactions/${sale.id}/cancel`, { method: 'POST', body }))}
        />
      )}

      {!open && (
        <>
          {canPay(sale) && can(SELL) && <Button title="Bayar" disabled={busy} onPress={() => setPanel('pay')} />}
          {next && can(UPDATE_STATUS) && <Button title={next.label} variant="outline" disabled={busy} onPress={advance} />}
          {canAddItems(sale) && can(SELL) && <Button title="Tambah item" variant="outline" disabled={busy} onPress={addItems} />}
          {!sale.is_cancelled && can(CANCEL) && <Button title="Batalkan transaksi" variant="danger" disabled={busy} onPress={() => setPanel('cancel')} />}
          {!sale.is_cancelled && !can(CANCEL) && (
            <AlertInfo
              severity="info"
              icon="info"
              description="Anda tidak punya akses untuk membatalkan transaksi. Hubungi owner atau pengguna yang berwenang."
            />
          )}
        </>
      )}
    </Screen>
  );
}
