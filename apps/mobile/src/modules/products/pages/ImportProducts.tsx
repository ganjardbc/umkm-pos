import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Redirect, router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { InfoRow } from '../../../components/InfoRow';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { ApiError, lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { radius, tags } from '../../../styles/theme';
import { parseProductBuffer, TEMPLATE_CSV, type ImportRow } from '../helpers/import';
import { PRODUCT_CREATE } from '../services/rbac';

// Mirrors the web's ImportProductsModal.vue.
export default function ImportProducts() {
  const { outlet, request } = useAuth();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [templateBusy, setTemplateBusy] = useState(false);
  const allowed = !!outlet?.permissions.includes(PRODUCT_CREATE);

  if (!allowed) return <Redirect href="/" />;

  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'text/csv',
          'text/comma-separated-values',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setFileName(asset.name);
      const buffer = await new File(asset.uri).arrayBuffer();
      const parsed = parseProductBuffer(buffer);
      setRows(parsed.rows);
      setErrors(parsed.errors);
    } catch {
      setRows([]);
      setErrors(['File tidak bisa dibaca. Gunakan CSV atau Excel (.xlsx).']);
    }
  };

  const shareTemplate = async () => {
    setTemplateBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Tidak didukung', 'Perangkat ini tidak mendukung berbagi file.');
        return;
      }
      const file = new File(Paths.cache, 'template-impor-produk.csv');
      if (file.exists) file.delete();
      file.create();
      await file.write(TEMPLATE_CSV);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Template Impor Produk' });
    } catch (e) {
      Alert.alert('Gagal', e instanceof Error ? e.message : 'Gagal membuat template.');
    } finally {
      setTemplateBusy(false);
    }
  };

  const submit = async () => {
    if (!outlet || !rows.length || errors.length) return;
    setBusy(true);
    try {
      const data = await request<{ created: number; categories_created?: number }>('/products/import', {
        method: 'POST',
        body: { outlet_id: outlet.id, rows },
      });
      const detail = `${data.created} produk ditambahkan${data.categories_created ? `, ${data.categories_created} kategori baru` : ''}.`;
      Alert.alert('Impor Berhasil', detail, [{ text: 'OK', onPress: () => router.back() }]);
    } catch (e) {
      if (lostAnswer(e)) {
        setErrors(['Koneksi terputus saat mengimpor. Periksa daftar produk terlebih dulu sebelum mencoba lagi agar tidak duplikat.']);
      } else if (e instanceof ApiError && e.errors?.length) {
        setErrors(e.errors);
      } else {
        setErrors([e instanceof Error ? e.message : 'Impor gagal.']);
      }
    } finally {
      setBusy(false);
    }
  };

  const canImport = rows.length > 0 && errors.length === 0 && !busy;

  return (
    <Screen
      title="Impor Produk"
      footer={
        <Button
          title={busy ? 'Mengimpor...' : `Impor ${rows.length || ''} Produk`.trim()}
          disabled={!canImport}
          onPress={submit}
        />
      }
    >
      <LoadingOverlay visible={busy} label="Mengimpor produk..." />
      <Card>
        <Text style={common.muted}>
          Unggah file CSV atau Excel dengan kolom <Text style={common.value}>nama</Text> dan <Text style={common.value}>harga</Text>.
          Kolom opsional: modal, kategori, stok, stok minimum. Stok masuk ke outlet yang sedang aktif. Kategori yang belum ada dibuat otomatis.
          Bila ada satu baris bermasalah, tidak ada produk yang diimpor.
        </Text>
        <View style={{ gap: 8 }}>
          <Button title="Pilih File (.csv / .xlsx)" disabled={busy} onPress={pickFile} />
          <Button
            title={templateBusy ? 'Menyiapkan...' : 'Bagikan Template CSV'}
            variant="outline"
            disabled={busy || templateBusy}
            onPress={shareTemplate}
          />
        </View>
        {!!fileName && (
          <Text style={common.message}>
            <Text style={common.value}>{fileName}</Text>: {rows.length} produk terbaca.
          </Text>
        )}
      </Card>

      {errors.length > 0 && (
        <View style={styles.errorBox}>
          {errors.map((msg, i) => (
            <ErrorText key={`${i}-${msg}`}>{msg}</ErrorText>
          ))}
        </View>
      )}

      {errors.length === 0 && rows.length > 0 && (
        <Card>
          <Text style={common.bold}>Pratinjau ({Math.min(rows.length, 5)} dari {rows.length})</Text>
          {rows.slice(0, 5).map((r, i) => (
            <View key={`${i}-${r.name}`} style={[i > 0 && common.divided, { gap: 4 }]}>
              <Text style={common.productName}>{r.name}</Text>
              <InfoRow label="Harga" value={rupiah(r.price)} />
              <InfoRow label="Kategori" value={r.category || '-'} />
              <InfoRow label="Stok" value={String(r.stock_qty ?? 0)} />
            </View>
          ))}
          {rows.length > 5 && <Text style={common.muted}>dan {rows.length - 5} produk lainnya</Text>}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  errorBox: {
    backgroundColor: tags.danger.bg,
    borderRadius: radius.md,
    padding: 12,
    gap: 6,
  },
});
