import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Redirect, router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showAlert } from '../../../components/ConfirmDialog';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { ApiError, lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { colors, font, radius, stats, tags } from '../../../styles/theme';
import { IMPORT_MAX_ROWS, parseProductBuffer, TEMPLATE_CSV, type ImportRow } from '../helpers/import';
import { PRODUCT_CREATE } from '../services/rbac';

const REQUIRED_COLS = ['nama', 'harga'];
const OPTIONAL_COLS = ['modal', 'kategori', 'stok', 'stok minimum'];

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
        showAlert({ title: 'Tidak didukung', message: 'Perangkat ini tidak mendukung berbagi file.', tone: 'warn' });
        return;
      }
      const file = new File(Paths.cache, 'template-impor-produk.csv');
      if (file.exists) file.delete();
      file.create();
      await file.write(TEMPLATE_CSV);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Template Impor Produk' });
    } catch (e) {
      showAlert({ title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal membuat template.', tone: 'danger' });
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
      showAlert({ title: 'Impor Berhasil', message: detail, tone: 'success', onOk: () => router.back() });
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
  const hasFile = !!fileName;

  return (
    <View style={common.fill}>
      <Screen
        title="Impor Produk"
        footer={
          <Button
            title={busy ? 'Mengimpor...' : rows.length ? `Impor ${rows.length} Produk` : 'Impor Produk'}
            disabled={!canImport}
            onPress={submit}
          />
        }
      >
        {/* Upload Dropzone */}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={pickFile}
          style={({ pressed }) => [
            styles.dropzone,
            hasFile && (errors.length ? styles.dropzoneError : styles.dropzoneReady),
            pressed && { opacity: 0.85 },
          ]}
        >
          <View
            style={[
              styles.dropIcon,
              hasFile && {
                backgroundColor: errors.length ? tags.danger.bg : tags.success.bg,
              },
            ]}
          >
            <Icon
              name={hasFile ? (errors.length ? 'warning' : 'check') : 'fileExport'}
              size={22}
              color={hasFile ? (errors.length ? tags.danger.fg : tags.success.fg) : colors.primary600}
            />
          </View>
          {hasFile ? (
            <>
              <Text style={common.productName} numberOfLines={1}>{fileName}</Text>
              <Text style={common.muted}>
                {errors.length ? `${errors.length} masalah ditemukan` : `${rows.length} produk siap diimpor`}
              </Text>
              <View style={styles.changePill}>
                <Text style={styles.changePillText}>Ganti File</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={common.productName}>Pilih File CSV atau Excel</Text>
              <Text style={common.muted}>Format .csv, .xlsx, atau .xls · Maks. {IMPORT_MAX_ROWS} produk</Text>
            </>
          )}
        </Pressable>

        {/* Template Row */}
        <Card
          onPress={busy || templateBusy ? undefined : shareTemplate}
          style={styles.templateCard}
        >
          <View style={styles.row}>
            <View style={styles.templateIcon}>
              <Icon name="download" size={18} color={stats.blue} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={common.productName}>
                {templateBusy ? 'Menyiapkan template...' : 'Template Impor CSV'}
              </Text>
              <Text style={common.muted}>Unduh atau bagikan contoh format siap pakai</Text>
            </View>
            <Icon name="chevronRight" size={12} color={colors.faint} />
          </View>
        </Card>

        {/* Format Guide */}
        <Card style={styles.sectionCard}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Format Kolom</Text>
          <View style={styles.colGroup}>
            <Text style={common.muted}>Wajib</Text>
            <View style={styles.chips}>
              {REQUIRED_COLS.map((c) => (
                <View key={c} style={[styles.chip, styles.chipRequired]}>
                  <Text style={styles.chipRequiredText}>{c}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.colGroup}>
            <Text style={common.muted}>Opsional</Text>
            <View style={styles.chips}>
              {OPTIONAL_COLS.map((c) => (
                <View key={c} style={styles.chip}>
                  <Text style={styles.chipText}>{c}</Text>
                </View>
              ))}
            </View>
          </View>
          <Text style={styles.note}>
            Stok masuk ke outlet aktif ({outlet?.name}). Kategori baru dibuat otomatis, dan seluruh file dibatalkan bila ada baris bermasalah.
          </Text>
        </Card>

        {/* Errors */}
        {errors.length > 0 && (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Perbaiki {errors.length} masalah:</Text>
            {errors.map((msg, i) => (
              <ErrorText key={`${i}-${msg}`}>• {msg}</ErrorText>
            ))}
          </View>
        )}

        {/* Preview */}
        {errors.length === 0 && rows.length > 0 && (
          <Card style={styles.sectionCard}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Pratinjau ({Math.min(rows.length, 5)} dari {rows.length})
            </Text>
            {rows.slice(0, 5).map((r, i) => (
              <View key={`${i}-${r.name}`} style={[styles.previewRow, i > 0 && styles.rowDivider]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={common.productName} numberOfLines={1}>{r.name}</Text>
                  <Text style={common.muted} numberOfLines={1}>{r.category || 'Tanpa kategori'}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={common.price}>{rupiah(r.price)}</Text>
                  <Text style={common.muted}>Stok {r.stock_qty ?? 0}</Text>
                </View>
              </View>
            ))}
            {rows.length > 5 && (
              <Text style={[common.muted, { paddingTop: 6 }]}>dan {rows.length - 5} produk lainnya</Text>
            )}
          </Card>
        )}
      </Screen>
      <LoadingOverlay visible={busy} label="Mengimpor produk..." />
    </View>
  );
}

const styles = StyleSheet.create({
  dropzone: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  dropzoneReady: { borderColor: colors.success, backgroundColor: '#f0fdf4' },
  dropzoneError: { borderColor: colors.danger, backgroundColor: '#fef2f2' },
  dropIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  changePill: {
    marginTop: 4,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  changePillText: { fontSize: font.caption, fontWeight: '700', color: colors.text },

  templateCard: { paddingVertical: 13, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  templateIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 10 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  colGroup: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipText: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  chipRequired: { backgroundColor: colors.primary50, borderColor: colors.primary50 },
  chipRequiredText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },
  note: { fontSize: font.caption, color: colors.muted, lineHeight: 18 },

  errorBox: {
    backgroundColor: tags.danger.bg,
    borderRadius: radius.xl,
    padding: 14,
    gap: 6,
  },
  errorTitle: { fontSize: font.label, fontWeight: '700', color: tags.danger.fg },

  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.divider },
});
