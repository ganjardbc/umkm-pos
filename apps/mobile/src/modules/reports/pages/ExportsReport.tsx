import { File, Paths } from 'expo-file-system';
import { Redirect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { ErrorText } from '../../../components/ErrorText';
import { FilterChips } from '../../../components/FilterChips';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { lastDays, sameDay, ymd, type Range } from '../../../helpers/calendar';
import { common } from '../../../styles/common';
import { EXPORT } from '../services/rbac';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV_MIME = 'text/csv';

const PERIODS = [
  { days: 0, label: 'Hari ini' },
  { days: 6, label: '7 hari' },
  { days: 30, label: '30 hari' },
];

type ExportItem = {
  key: string;
  title: string;
  description: string;
  mimeType: string;
  filename: (stamp: string) => string;
  path: (query: string) => string;
};

const EXPORTS: ExportItem[] = [
  {
    key: 'summary',
    title: 'Ringkasan Penjualan',
    description: 'Total pendapatan, transaksi, dan rata-rata nilai pesanan (.xlsx)',
    mimeType: XLSX_MIME,
    filename: (s) => `Sales_Summary_${s}.xlsx`,
    path: (q) => `/reports/export/summary?${q}`,
  },
  {
    key: 'daily',
    title: 'Laporan Harian',
    description: 'Tren penjualan harian dan data transaksi (.xlsx)',
    mimeType: XLSX_MIME,
    filename: (s) => `Daily_Reports_${s}.xlsx`,
    path: (q) => `/reports/export/daily?${q}`,
  },
  {
    key: 'top-products',
    title: 'Produk Terlaris',
    description: 'Produk terlaris berdasarkan pendapatan (10 Teratas, .xlsx)',
    mimeType: XLSX_MIME,
    filename: (s) => `Top_Products_${s}.xlsx`,
    path: (q) => `/reports/export/top-products?${q}&limit=10`,
  },
  {
    key: 'outlets',
    title: 'Perbandingan Outlet',
    description: 'Pendapatan dan jumlah transaksi per outlet (.xlsx)',
    mimeType: XLSX_MIME,
    filename: (s) => `Outlet_Comparison_${s}.xlsx`,
    path: (q) => `/reports/export/outlet-comparison?${q}`,
  },
  {
    key: 'transactions',
    title: 'Laporan Transaksi',
    description: 'Riwayat transaksi detail dengan metode pembayaran dan status (.csv)',
    mimeType: CSV_MIME,
    filename: (s) => `Transaction_Report_${s}.csv`,
    path: (q) => `/reports/export/transactions?${q}`,
  },
];

// Mirrors the web's /reports/exports.
export default function ExportsReport() {
  const { outlet, download } = useAuth();
  const [range, setRange] = useState<{ from: Date; to: Date }>(() => lastDays(30));
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const allowed = !!outlet?.permissions.includes(EXPORT);

  if (!allowed) return <Redirect href="/" />;

  const selectedPreset = PERIODS.find((p) => {
    const preset = lastDays(p.days);
    return sameDay(range.from, preset.from) && sameDay(range.to, preset.to);
  })?.days ?? -1;

  const onRangeChange = (next: Range) => {
    if (next.from) setRange({ from: next.from, to: next.to ?? next.from });
  };

  const runExport = async (item: ExportItem) => {
    if (!outlet) return;
    setBusyKey(item.key);
    setErrors((prev) => ({ ...prev, [item.key]: '' }));
    try {
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Perangkat ini tidak mendukung berbagi file.');
      }
      const query = `date_from=${ymd(range.from)}&date_to=${ymd(range.to)}&outlet_id=${outlet.id}`;
      const buffer = await download(item.path(query));
      const file = new File(Paths.cache, item.filename(ymd(new Date())));
      if (file.exists) file.delete();
      file.create();
      await file.write(new Uint8Array(buffer));
      await Sharing.shareAsync(file.uri, { mimeType: item.mimeType, dialogTitle: item.title });
    } catch (e) {
      setErrors((prev) => ({ ...prev, [item.key]: e instanceof Error ? e.message : 'Gagal mengunduh file.' }));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Screen title="Export Laporan">
      <FilterChips
        items={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
        selected={selectedPreset}
        onSelect={(d) => setRange(lastDays(d))}
      />
      <DateRangeField title="Periode" value={range} onChange={onRangeChange} allowClear={false} />
      {EXPORTS.map((item) => {
        const loading = busyKey === item.key;
        const err = errors[item.key];
        return (
          <Card key={item.key}>
            <View style={{ gap: 4 }}>
              <Text style={common.productName}>{item.title}</Text>
              <Text style={common.muted}>{item.description}</Text>
            </View>
            {!!err && <ErrorText>{err}</ErrorText>}
            <Button
              title={loading ? 'Mengunduh...' : 'Unduh & Bagikan'}
              variant="outline"
              disabled={busyKey !== null}
              onPress={() => runExport(item)}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
