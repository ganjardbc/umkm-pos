import { Redirect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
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
import { useAuth } from '../../../helpers/auth';
import { thisMonth, ymd } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { shareDownload } from '../../../helpers/shareDownload';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { stats } from '../../../styles/theme';
import { Stat } from '../../dashboard/components/Stat';
import { READ as PURCHASE_READ } from '../../purchase/services/rbac';
import { EXPORT } from '../services/rbac';

type Totals = { purchase_count: number; total: number; paid: number; debt: number };
type Report = {
  totals: Totals;
  suppliers: (Totals & { supplier_id: string | null; name: string | null })[];
  products: { product_id: string | null; name: string; qty: number; total: number }[];
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Laporan Pembelian, as on the web. */
export default function PurchaseReport() {
  const { outlet, request, download } = useAuth();
  const [range, setRange] = useState(thisMonth);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const latest = useRef(0);
  const allowed = !!outlet?.permissions.includes(PURCHASE_READ);
  const query = `date_from=${ymd(range.from)}&date_to=${ymd(range.to)}&outlet_id=${outlet?.id}`;

  const load = async () => {
    if (!allowed) return;
    const id = ++latest.current;
    setError('');
    setReport(null);
    try {
      const data = await request<Report>(`/reports/purchases?${query}`);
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

  if (!allowed) return <Redirect href="/" />;

  const share = async () => {
    setExporting(true);
    setExportError('');
    try {
      await shareDownload(download, {
        path: `/reports/export/purchases?${query}`,
        filename: `Pembelian_${ymd(range.from)}_${ymd(range.to)}.xlsx`,
        title: 'Laporan Pembelian',
      });
    } catch (e) {
      setExportError(message(e));
    }
    setExporting(false);
  };

  const totals = report?.totals;
  return (
    <Screen title="Laporan Pembelian">
      <DateRangeField
        title="Periode"
        value={range}
        allowClear={false}
        onChange={({ from, to }) => from && setRange({ from, to: to ?? from })}
      />
      {!!error && <ErrorRetry message={`Laporan pembelian gagal dimuat. ${error}`} onRetry={load} />}
      {!report && !error && <Loading />}
      {report && !report.totals.purchase_count && (
        <EmptyState icon="shoppingBag" title="Belum ada pembelian" description="Tidak ada pembelian di outlet ini pada periode yang dipilih." />
      )}
      {!!totals?.purchase_count && report && (
        <>
          <View style={common.chips}>
            <Stat label="Total pembelian" value={rupiah(totals.total)} color={stats.blue} />
            <Stat label="Sudah dibayar" value={rupiah(totals.paid)} color={stats.green} />
            <Stat label="Sisa utang" value={rupiah(totals.debt)} color={stats.orange} />
            <Stat label="Jumlah pembelian" value={totals.purchase_count} color={stats.purple} />
          </View>
          <Text style={common.muted}>
            Sudah dibayar dan sisa utang dihitung sampai sekarang, untuk pembelian di periode ini. Pembelian yang dibatalkan tidak
            dihitung.
          </Text>
          <Card>
            <Text accessibilityRole="header" style={common.productName}>Per supplier</Text>
            {report.suppliers.map((item) => (
              <View key={item.supplier_id ?? ''}>
                <InfoRow label={item.name || 'Tanpa supplier'} labelStyle={common.message} value={rupiah(item.total)} />
                <Text style={common.muted}>
                  {item.purchase_count} pembelian{item.debt ? ` · utang ${rupiah(item.debt)}` : ''}
                </Text>
              </View>
            ))}
          </Card>
          <Card>
            <Text accessibilityRole="header" style={common.productName}>Per barang</Text>
            {report.products.map((item) => (
              <View key={item.product_id ?? item.name}>
                <InfoRow label={item.name} labelStyle={common.message} value={rupiah(item.total)} />
                <Text style={common.muted}>{item.qty} buah · rata-rata {rupiah(item.total / item.qty)}</Text>
              </View>
            ))}
          </Card>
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
