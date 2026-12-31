import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { SelectField } from '../../../components/SelectField';
import { SwitchCard } from '../../../components/SwitchCard';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { ApiError, lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { OptionGroupsEditor } from '../components/OptionGroupsEditor';
import { optionError, slugify, toOptionGroups, type OptionGroup } from '../helpers/form';

type Detail = {
  name: string;
  category_id?: string | null;
  price: string | number;
  cost?: string | number;
  min_stock?: number;
  is_active: boolean;
  product_option_groups?: Parameters<typeof toOptionGroups>[0];
};

type Values = {
  name: string;
  category_id: string;
  price: number | null;
  cost: number;
  stock_qty: number;
  min_stock: number;
  is_active: boolean;
  groups: OptionGroup[];
};

const EMPTY: Values = { name: '', category_id: '', price: null, cost: 0, stock_qty: 0, min_stock: 0, is_active: true, groups: [] };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** /products/new and /products/edit/[id]. The photo is changed on the detail page. */
export default function ProductForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { outlet, request } = useAuth();
  const [values, setValues] = useState<Values | null>(id ? null : EMPTY);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoadError('');
    request<{ id: string; name: string }[]>('/products/categories/active/list')
      .then(setCategories)
      .catch((e) => setLoadError(message(e)));
    if (!id) return;
    request<Detail>(`/products/${id}?outlet_id=${outlet?.id}`)
      .then((p) =>
        setValues({
          name: p.name,
          category_id: p.category_id ?? '',
          price: Number(p.price),
          cost: Number(p.cost ?? 0),
          stock_qty: 0,
          min_stock: p.min_stock ?? 0,
          is_active: p.is_active,
          groups: toOptionGroups(p.product_option_groups),
        }),
      )
      .catch((e) => setLoadError(message(e)));
  };

  useEffect(load, [id]);

  const set = (change: Partial<Values>) => setValues((v) => v && { ...v, ...change });
  const title = id ? 'Ubah Produk' : 'Tambah Produk';

  const save = async () => {
    if (!values || values.price === null) return;
    const slug = slugify(values.name);
    if (!id && !slug) return setError('Nama produk harus berisi huruf atau angka.');
    const invalid = optionError(values.groups);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    const body = {
      outlet_id: outlet?.id,
      name: values.name.trim(),
      category_id: values.category_id || null,
      price: values.price,
      cost: values.cost,
      min_stock: values.min_stock,
      is_active: values.is_active,
      // Always sent: the API replaces all groups, so removals are explicit.
      option_groups: values.groups,
    };
    try {
      if (id) {
        await request(`/products/${id}`, { method: 'PATCH', body });
        router.back();
      } else {
        const created = await request<{ id: string }>('/products', { method: 'POST', body: { ...body, slug, stock_qty: values.stock_qty } });
        router.replace(`/products/${created.id}`);
      }
    } catch (e) {
      if (!id && lostAnswer(e)) setError('Jawaban server tidak diterima. Cek daftar produk dulu: produk mungkin sudah tersimpan.');
      else setError(e instanceof ApiError && e.status === 409 ? 'Sudah ada produk dengan nama serupa. Cek daftar produk, atau ubah namanya.' : message(e));
      setBusy(false);
    }
  };

  const field = (label: string, value: number | null, onChange: (text: string) => void) => (
    <Field label={label} keyboardType="number-pad" maxLength={13} placeholder="0" value={value === null ? '' : String(value)} onChangeText={onChange} />
  );

  const moneyField = (label: string, value: number | null, onChange: (digits: string) => void) => (
    <Field
      label={label}
      keyboardType="number-pad"
      maxLength={18}
      placeholder="Rp0"
      value={value === null ? '' : rupiah(value)}
      onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen title={title} footer={values && <Button title="Simpan" disabled={busy || !values.name.trim() || values.price === null} onPress={save} />}>
        {!!loadError && <ErrorRetry message={`Gagal memuat. ${loadError}`} onRetry={load} />}
        {!values && !loadError && <Loading />}
        {values && (
          <>
            <Field label="Nama produk" autoCorrect={false} maxLength={150} value={values.name} onChangeText={(name) => set({ name })} />
            <SelectField
              title="Kategori"
              placeholder="Tanpa kategori"
              items={[{ id: '', label: 'Tanpa kategori' }, ...categories.map((c) => ({ id: c.id, label: c.name }))]}
              value={values.category_id}
              onChange={(category_id) => set({ category_id })}
            />
            <View style={styles.row}>
              <View style={styles.col}>
                {moneyField('Harga jual', values.price, (d) => set({ price: d ? Number(d) : null }))}
              </View>
              <View style={styles.col}>
                {moneyField('Modal', values.cost, (d) => set({ cost: d ? Number(d) : 0 }))}
              </View>
            </View>
            {values.price !== null && !!values.cost && (
              <Text style={[common.muted, values.cost > values.price && { color: colors.danger }]}>
                {values.cost > values.price
                  ? `Modal lebih besar dari harga jual, rugi ${rupiah(values.cost - values.price)} per item.`
                  : `Laba per item ${rupiah(values.price - values.cost)}${values.price > 0 ? ` (${Math.round(((values.price - values.cost) / values.price) * 100)}% dari harga jual)` : ''}`}
              </Text>
            )}
            {!id ? (
              <>
                <View style={styles.row}>
                  <View style={styles.col}>{field('Stok awal', values.stock_qty, (text) => set({ stock_qty: toNumber(text) }))}</View>
                  <View style={styles.col}>{field('Stok minimum', values.min_stock, (text) => set({ min_stock: toNumber(text) }))}</View>
                </View>
                {values.stock_qty <= 0 && (
                  <AlertInfo
                    severity="warn"
                    icon="warning"
                    description="Dengan stok 0, produk tampil Habis di Kasir dan belum bisa dijual. Isi stok awal."
                  />
                )}
              </>
            ) : (
              field('Stok minimum', values.min_stock, (text) => set({ min_stock: toNumber(text) }))
            )}
            <SwitchCard
              title="Aktif dijual"
              description={values.is_active ? 'Tampil di kasir dan katalog pelanggan' : 'Disembunyikan dari kasir dan katalog'}
              value={values.is_active}
              onValueChange={(is_active) => set({ is_active })}
            />
            <OptionGroupsEditor groups={values.groups} onChange={(groups) => set({ groups })} />
            {!!error && <ErrorText assertive>{error}</ErrorText>}
          </>
        )}
      </Screen>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
});
