import { Redirect, router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { money, rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { BalanceHero } from '../components/BalanceHero';
import { MovementSheet, type Mode } from '../components/MovementSheet';
import { walletType } from '../helpers/categories';
import { getBalances, type Wallet } from '../services/api';
import { CREATE, MANAGE, READ } from '../services/rbac';

/** Kas & Rekening: the balance of every drawer and account of this outlet. */
export default function Wallets() {
  const { outlet, request } = useAuth();
  const [wallets, setWallets] = useState<Wallet[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sheet, setSheet] = useState<Mode | null>(null);
  const latest = useRef(0);
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const allowed = can(READ);

  const load = async () => {
    if (!allowed || !outlet) return;
    const id = ++latest.current;
    setError('');
    try {
      const found = await getBalances(request, outlet.id);
      if (id === latest.current) setWallets(found);
    } catch (e) {
      if (id === latest.current) setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id]),
  );

  if (!allowed) return <Redirect href="/" />;

  return (
    <Screen title="Kas & Rekening">
      {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
      {!!error && <ErrorRetry message={`Saldo gagal dimuat. ${error}`} onRetry={load} />}
      {!wallets && !error && <Loading />}
      {!!wallets?.length && (
        <BalanceHero
          label="Total saldo"
          balance={money(wallets.reduce((sum, w) => sum + w.balance, 0))}
          actions={
            can(CREATE)
              ? [
                  { title: 'Catat', onPress: () => setSheet('out') },
                  { title: 'Pindah', disabled: wallets.length < 2, onPress: () => setSheet('transfer') },
                ]
              : undefined
          }
        />
      )}
      <View style={common.chips}>
        <Button small variant="secondary" icon="transfer" title="Arus Kas" onPress={() => router.push('/reports/cash-flow')} />
        {can(MANAGE) && <Button small variant="secondary" icon="tags" title="Kategori" onPress={() => router.push('/wallets/categories')} />}
        {can(MANAGE) && <Button small variant="secondary" icon="cog" title="Kelola Wallet" onPress={() => router.push('/wallets/manage')} />}
      </View>
      {wallets?.length === 0 && (
        <EmptyState
          icon="wallet"
          title="Belum ada wallet"
          description="Outlet ini belum punya laci atau rekening yang bisa kamu lihat."
        />
      )}
      {wallets?.map((wallet) => (
        <Card key={wallet.id} onPress={() => router.push(`/wallets/${wallet.id}`)} style={styles.card}>
          <View style={common.avatar}>
            <Icon name={walletType(wallet.type).icon} size={18} color={colors.primary} />
          </View>
          <View style={styles.info}>
            <Text numberOfLines={1} style={common.productName}>{wallet.name}</Text>
            <Text numberOfLines={1} style={common.muted}>
              {walletType(wallet.type).label} · {wallet.outlet_name || 'Semua outlet'}
            </Text>
          </View>
          <View style={styles.end}>
            <Text style={[common.productName, wallet.balance < 0 && { color: colors.danger }]}>{rupiah(wallet.balance)}</Text>
            {wallet.balance < 0 && <Tag label="Minus" severity="danger" />}
          </View>
          <Icon name="chevronRight" size={12} color={colors.faint} />
        </Card>
      ))}
      {sheet && wallets && (
        <MovementSheet
          wallets={wallets}
          initialMode={sheet}
          onClose={() => setSheet(null)}
          onSaved={(message) => {
            setSheet(null);
            setNotice(message);
            load();
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 14 },
  info: { flex: 1, gap: 3 },
  end: { alignItems: 'flex-end', gap: 4 },
});
