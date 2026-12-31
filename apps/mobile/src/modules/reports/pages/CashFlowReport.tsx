import { Redirect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { SelectField } from '../../../components/SelectField';
import { useAuth } from '../../../helpers/auth';
import { thisMonth, ymd } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { shareDownload } from '../../../helpers/shareDownload';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { stats } from '../../../styles/theme';
import { Stat } from '../../dashboard/components/Stat';
import { categoryLabel } from '../../wallet/helpers/categories';
import { getBalances, type Wallet } from '../../wallet/services/api';
import { READ as WALLET_READ } from '../../wallet/services/rbac';
import { EXPORT } from '../services/rbac';

type FlowRow = { category: string; category_id: string | null; category_name: string | null; amount: number };
type Flow = {
  opening_balance: number;
  in: FlowRow[];
  out: FlowRow[];
  total_in: number;
  total_out: number;
  closing_balance: number;
};
type Report = { wallets: (Flow & { id: string; name: string })[]; totals: Flow & { transfer_net: number } };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Arus Kas, as on the web. */
export default function CashFlowReport() {
  const { outlet, request, download } = useAuth();
  const [range, setRange] = useState(thisMonth);
  const [walletId, setWalletId] = useState('');
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const latest = useRef(0);
  const allowed = !!outlet?.permissions.includes(WALLET_READ);
  const query = `date_from=${ymd(range.from)}&date_to=${ymd(range.to)}&outlet_id=${outlet?.id}${walletId ? `&wallet_id=${walletId}` : ''}`;

  const load = async () => {
    if (!allowed) return;
    const id = ++latest.current;
    setError('');
    setReport(null);
    try {
      const data = await request<Report>(`/reports/cash-flow?${query}`);
      if (id === latest.current) setReport(data);
    } catch (e) {
      if (id === latest.current) setError(message(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [query]),
  );

  useEffect(() => {
    setWalletId('');
    // Without the names the report still covers every wallet.
    if (allowed && outlet) getBalances(request, outlet.id, true).then(setWallets).catch(() => setWallets([]));
  }, [outlet?.id]);

  if (!allowed) return <Redirect href="/" />;

  const share = async () => {
    setExporting(true);
    setExportError('');
    try {
      await shareDownload(download, {
        path: `/reports/export/cash-flow?${query}`,
        filename: `Arus_Kas_${ymd(range.from)}_${ymd(range.to)}.xlsx`,
        title: 'Arus Kas',
      });
    } catch (e) {
      setExportError(message(e));
    }
    setExporting(false);
  };

  const side = (title: string, rows: FlowRow[]) => (
    <Card>
      <Text accessibilityRole="header" style={common.productName}>{title}</Text>
      {!rows.length && <Text style={common.muted}>Tidak ada.</Text>}
      {rows.map((row) => (
        <InfoRow
          key={`${row.category}-${row.category_id}`}
          label={row.category_name || categoryLabel(row.category)}
          labelStyle={common.message}
          value={rupiah(row.amount)}
        />
      ))}
    </Card>
  );

  const totals = report?.totals;
  return (
    <Screen title="Arus Kas">
      <DateRangeField
        title="Periode"
        value={range}
        allowClear={false}
        onChange={({ from, to }) => from && setRange({ from, to: to ?? from })}
      />
      <SelectField
        hideLabel
        title="Wallet"
        items={[{ id: '', label: 'Semua wallet' }, ...wallets.map((w) => ({ id: w.id, label: w.name }))]}
        value={walletId}
        onChange={setWalletId}
      />
      {!!error && <ErrorRetry message={`Arus kas gagal dimuat. ${error}`} onRetry={load} />}
      {!report && !error && <Loading />}
      {report && !report.wallets.length && (
        <EmptyState icon="chartLine" title="Belum ada data" description="Tidak ada wallet yang bisa ditampilkan untuk pilihan ini." />
      )}
      {!!report?.wallets.length && totals && (
        <>
          <View style={common.chips}>
            <Stat label="Saldo awal periode" value={rupiah(totals.opening_balance)} color={stats.blue} />
            <Stat label="Uang masuk" value={rupiah(totals.total_in)} color={stats.green} />
            <Stat label="Uang keluar" value={rupiah(totals.total_out)} color={stats.red} />
            <Stat label="Saldo akhir periode" value={rupiah(totals.closing_balance)} color={stats.purple} />
          </View>
          {!!totals.transfer_net && (
            <Text style={common.muted}>
              Termasuk pindah dana dengan wallet di luar pilihan ini: {rupiah(totals.transfer_net)}.
            </Text>
          )}
          {side('Masuk per kategori', totals.in)}
          {side('Keluar per kategori', totals.out)}
          {report.wallets.length > 1 && (
            <Card>
              <Text accessibilityRole="header" style={common.productName}>Per wallet</Text>
              {report.wallets.map((wallet) => (
                <View key={wallet.id} style={{ gap: 2 }}>
                  <InfoRow label={wallet.name} labelStyle={common.message} value={rupiah(wallet.closing_balance)} />
                  <Text style={common.muted}>
                    Awal {rupiah(wallet.opening_balance)} · Masuk {rupiah(wallet.total_in)} · Keluar {rupiah(wallet.total_out)}
                  </Text>
                </View>
              ))}
            </Card>
          )}
          {!!exportError && <ErrorText>{exportError}</ErrorText>}
          {!!outlet?.permissions.includes(EXPORT) && (
            <Button
              title={exporting ? 'Mengunduh...' : 'Unduh Excel & Bagikan'}
              icon="download"
              variant="outline"
              disabled={exporting}
              onPress={share}
            />
          )}
        </>
      )}
    </Screen>
  );
}
