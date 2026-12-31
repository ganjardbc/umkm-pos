import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showConfirm } from '../../../components/ConfirmDialog';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { SelectField } from '../../../components/SelectField';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';
import { WalletFormSheet } from '../components/WalletFormSheet';
import { getBalances, type Wallet } from '../services/api';
import { MANAGE } from '../services/rbac';

type Destination = { payment_method: string; wallet_id: string };
type Usable = { id: string; name: string; type: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Kelola Wallet: add, rename and switch off wallets, and choose where each payment method goes. */
export default function ManageWallets() {
  const { outlet, request } = useAuth();
  const [wallets, setWallets] = useState<Wallet[] | null>(null);
  // Every usable wallet: a manager may keep a shared one they cannot read the balance of.
  const [usable, setUsable] = useState<Usable[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Wallet | 'new' | null>(null);
  const allowed = !!outlet?.permissions.includes(MANAGE);
  const path = `/outlets/${outlet?.id}/payment-wallets`;

  const load = async () => {
    if (!allowed || !outlet) return;
    setLoadError('');
    try {
      const [balances, names, mapped] = await Promise.all([
        getBalances(request, outlet.id, true),
        request<Usable[]>(`/wallets?outlet_id=${outlet.id}`),
        request<Destination[]>(path),
      ]);
      setWallets(balances);
      setUsable(names);
      setDestinations(mapped);
    } catch (e) {
      setLoadError(message(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id]),
  );

  if (!allowed) return <Redirect href="/" />;

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(done);
      await load();
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };

  const setActive = (wallet: Wallet, is_active: boolean) =>
    run(
      () => request(`/wallets/${wallet.id}`, { method: 'PATCH', body: { is_active } }),
      is_active ? 'Wallet diaktifkan.' : 'Wallet dinonaktifkan.',
    );

  const toggle = (wallet: Wallet) => {
    if (!wallet.is_active) return setActive(wallet, true);
    showConfirm({
      title: 'Nonaktifkan Wallet',
      message: `Nonaktifkan ${wallet.name}? Riwayatnya tetap tersimpan.`,
      confirmText: 'Nonaktifkan',
      tone: 'warn',
      onConfirm: () => setActive(wallet, false),
    });
  };

  return (
    <View style={common.fill}>
      <Screen title="Kelola Wallet" footer={wallets && <Button title="Tambah Wallet" onPress={() => setEditing('new')} />}>
        {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
        {!!error && <ErrorText assertive>{error}</ErrorText>}
        {!!loadError && <ErrorRetry message={`Wallet gagal dimuat. ${loadError}`} onRetry={load} />}
        {!wallets && !loadError && <Loading />}
        {wallets?.map((wallet) => (
          <Card key={wallet.id}>
            <View style={common.between}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={common.productName}>{wallet.name}</Text>
                <Text numberOfLines={1} style={common.muted}>
                  {wallet.outlet_name || 'Semua outlet'} · {rupiah(wallet.balance)}
                </Text>
              </View>
              {!wallet.is_active && <Tag label="Nonaktif" severity="secondary" />}
            </View>
            <View style={common.chips}>
              <Button small variant="secondary" title="Riwayat" onPress={() => router.push(`/wallets/${wallet.id}`)} />
              <Button small variant="secondary" title="Ubah" onPress={() => setEditing(wallet)} />
              <Button
                small
                variant={wallet.is_active ? 'danger' : 'outline'}
                title={wallet.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                onPress={() => toggle(wallet)}
              />
            </View>
          </Card>
        ))}
        {wallets && !!destinations.length && (
          <Card>
            <View style={{ gap: 2 }}>
              <Text accessibilityRole="header" style={common.bold}>Uang penjualan masuk ke</Text>
              <Text style={common.muted}>Hanya berlaku untuk penjualan berikutnya di outlet ini.</Text>
            </View>
            {destinations.map((row) => (
              <SelectField
                key={row.payment_method}
                title={PAYMENT_LABELS[row.payment_method] ?? row.payment_method}
                placeholder="Pilih wallet"
                items={usable
                  .filter((w) => (w.type === 'cash') === (row.payment_method === 'cash'))
                  .map((w) => ({ id: w.id, label: w.name }))}
                value={row.wallet_id}
                onChange={(wallet_id) =>
                  setDestinations((all) => all.map((d) => (d.payment_method === row.payment_method ? { ...d, wallet_id } : d)))
                }
              />
            ))}
            <Button
              title="Simpan Tujuan"
              variant="outline"
              onPress={() =>
                run(
                  () =>
                    request(path, {
                      method: 'PUT',
                      body: { methods: destinations.map(({ payment_method, wallet_id }) => ({ payment_method, wallet_id })) },
                    }),
                  'Tujuan pembayaran tersimpan.',
                )
              }
            />
          </Card>
        )}
      </Screen>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
      {editing && (
        <WalletFormSheet
          wallet={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            setError('');
            setNotice(text);
            load();
          }}
        />
      )}
    </View>
  );
}
