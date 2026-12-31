import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { dateTime, rupiah, shortDate } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { CREATE as WALLET_CREATE } from '../../wallet/services/rbac';
import { CancelPurchaseSheet, type Corrected } from '../components/CancelPurchaseSheet';
import { EditPurchaseSheet } from '../components/EditPurchaseSheet';
import { LinkSpendingSheet } from '../components/LinkSpendingSheet';
import { PaySheet } from '../components/PaySheet';
import { statusTag } from '../helpers/status';
import type { PurchaseDetail, Spending } from '../services/api';
import { CREATE, MANAGE, READ } from '../services/rbac';

export default function PurchaseDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outlet, request } = useAuth();
  const [purchase, setPurchase] = useState<PurchaseDetail | null>(null);
  const [unlinked, setUnlinked] = useState<Spending[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [costKept, setCostKept] = useState<string[]>([]);
  const [sheet, setSheet] = useState<'pay' | 'edit' | 'cancel' | 'link' | null>(null);
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const allowed = can(READ);

  // Spending since the purchase that may have paid it, e.g. a cashier paying the supplier from the drawer.
  const loadUnlinked = (p: PurchaseDetail) => {
    setUnlinked([]);
    if (!can(CREATE) || p.debt <= 0) return;
    request<Spending[]>(`/purchases/unlinked-spending?outlet_id=${p.outlet.id}&date_from=${p.purchased_on}`)
      .then(setUnlinked)
      // Only the shortcut to link spending is missing.
      .catch(() => {});
  };

  const load = () => {
    setError('');
    request<PurchaseDetail>(`/purchases/${id}`)
      .then((found) => {
        setPurchase(found);
        loadUnlinked(found);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(
    useCallback(() => {
      if (allowed) load();
    }, [id, outlet?.id]),
  );

  if (!allowed) return <Redirect href="/" />;

  const changed = (next: PurchaseDetail, message: string) => {
    setSheet(null);
    setNotice(message);
    setPurchase(next);
    loadUnlinked(next);
  };
  const corrected = (next: Corrected, message: string) => {
    setCostKept(next.cost_kept);
    changed(next, message);
  };
  // A refusal or a lost answer may still have changed it.
  const close = () => {
    setSheet(null);
    load();
  };

  const canPay = can(CREATE) && can(WALLET_CREATE);
  const facts = purchase
    ? [
        ['Tanggal', shortDate(purchase.purchased_on)],
        ['Outlet', purchase.outlet.name],
        ['No. nota', purchase.invoice_no],
        ['Telepon', purchase.supplier?.phone],
        ['Catatan', purchase.note],
        ['Alasan batal', purchase.cancel_reason],
      ].filter((fact): fact is [string, string] => !!fact[1])
    : [];

  return (
    <View style={common.fill}>
      <Screen
        title={purchase ? purchase.supplier?.name || 'Tanpa supplier' : 'Pembelian'}
        footer={
          purchase && canPay && purchase.status !== 'cancelled' && purchase.debt > 0 ? (
            <Button title="Bayar" onPress={() => setSheet('pay')} />
          ) : undefined
        }
      >
        {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
        {!!error && <ErrorRetry message={`Pembelian gagal dimuat. ${error}`} onRetry={load} />}
        {!purchase && !error && <Loading />}
        {purchase && (
          <>
            {!!costKept.length && (
              <AlertInfo
                severity="warn"
                icon="warning"
                description={`Harga modal ${costKept.join(', ')} sudah berubah sejak pembelian ini, jadi dibiarkan. Periksa di halaman produk.`}
              />
            )}
            <Card>
              <View style={common.between}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={common.muted}>{purchase.debt > 0 ? 'Sisa utang' : 'Total'}</Text>
                  <Text style={common.title}>{rupiah(purchase.debt > 0 ? purchase.debt : purchase.total)}</Text>
                  {purchase.debt > 0 && (
                    <Text style={common.muted}>
                      dari total {rupiah(purchase.total)}
                      {purchase.due_on ? ` · jatuh tempo ${shortDate(purchase.due_on)}` : ''}
                    </Text>
                  )}
                </View>
                <Tag {...statusTag(purchase)} />
              </View>
              {facts.map(([label, value]) => (
                <InfoRow key={label} label={label} value={value} />
              ))}
              {purchase.status !== 'cancelled' && can(MANAGE) && (
                <View style={common.chips}>
                  <Button small variant="secondary" title="Ubah" onPress={() => setSheet('edit')} />
                  <Button small variant="danger" title="Batalkan" onPress={() => setSheet('cancel')} />
                </View>
              )}
            </Card>
            <Card>
              <Text accessibilityRole="header" style={common.productName}>Barang</Text>
              {purchase.items.map((item) => (
                <View key={item.id} style={[common.between, { alignItems: 'flex-start' }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.message}>{item.product_name}</Text>
                    <Text style={common.muted}>{item.qty} × {rupiah(item.subtotal / item.qty)}</Text>
                    {item.cost_before !== item.cost_after && (
                      <Text style={common.muted}>Modal {rupiah(item.cost_before)} → {rupiah(item.cost_after)}</Text>
                    )}
                  </View>
                  <Text style={common.value}>{rupiah(item.subtotal)}</Text>
                </View>
              ))}
            </Card>
            <Card>
              <Text accessibilityRole="header" style={common.productName}>Pembayaran</Text>
              {!purchase.payments.length && <Text style={common.muted}>Belum ada pembayaran.</Text>}
              {purchase.payments.map((payment) => (
                <View key={payment.entry_id} style={[common.between, { alignItems: 'flex-start' }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.message}>
                      {payment.wallet_name}
                      {payment.is_reversed ? ' · Dikoreksi' : ''}
                    </Text>
                    <Text style={common.muted}>{dateTime(payment.occurred_at)}</Text>
                  </View>
                  <Text style={[common.value, payment.is_reversed && { textDecorationLine: 'line-through', color: colors.faint }]}>
                    {rupiah(payment.amount)}
                  </Text>
                </View>
              ))}
              {!!unlinked.length && purchase.debt > 0 && (
                <Button small variant="outline" title="Hubungkan catatan belanja" onPress={() => setSheet('link')} />
              )}
            </Card>
          </>
        )}
      </Screen>
      {sheet === 'pay' && purchase && <PaySheet purchase={purchase} onClose={close} onSaved={changed} />}
      {sheet === 'link' && purchase && <LinkSpendingSheet purchase={purchase} entries={unlinked} onClose={close} onSaved={changed} />}
      {sheet === 'edit' && purchase && <EditPurchaseSheet purchase={purchase} onClose={close} onSaved={corrected} />}
      {sheet === 'cancel' && purchase && <CancelPurchaseSheet purchase={purchase} onClose={close} onSaved={corrected} />}
    </View>
  );
}
