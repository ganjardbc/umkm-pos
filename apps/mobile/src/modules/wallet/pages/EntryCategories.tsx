import { Redirect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { CategoryFormSheet } from '../components/CategoryFormSheet';
import { CATEGORY_GROUPS, groupOf, type CustomCategory } from '../helpers/categories';
import { MANAGE } from '../services/rbac';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The merchant's own money categories. */
export default function EntryCategories() {
  const { outlet, request } = useAuth();
  const [categories, setCategories] = useState<CustomCategory[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<CustomCategory | 'new' | null>(null);
  const allowed = !!outlet?.permissions.includes(MANAGE);

  const load = async () => {
    if (!allowed) return;
    setLoadError('');
    try {
      setCategories(await request<CustomCategory[]>('/entry-categories'));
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

  // Reversible, so no confirmation.
  const toggle = async (item: CustomCategory) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/entry-categories/${item.id}`, { method: 'PATCH', body: { is_active: !item.is_active } });
      setNotice(item.is_active ? 'Kategori dinonaktifkan.' : 'Kategori diaktifkan.');
      await load();
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };

  return (
    <View style={common.fill}>
      <Screen title="Kategori Kas" footer={categories && <Button title="Tambah Kategori" onPress={() => setEditing('new')} />}>
        {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
        {!!error && <ErrorText assertive>{error}</ErrorText>}
        {!!loadError && <ErrorRetry message={`Kategori gagal dimuat. ${loadError}`} onRetry={load} />}
        {!categories && !loadError && <Loading />}
        {categories?.length === 0 && (
          <EmptyState icon="tags" title="Belum ada kategori sendiri" description={'Contoh: "Uang parkir" di kelompok Biaya usaha.'} />
        )}
        {categories?.map((item) => (
          <Card key={item.id}>
            <View style={common.between}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
                <Text numberOfLines={1} style={common.muted}>
                  {item.direction === 'in' ? 'Pemasukan' : 'Pengeluaran'} ·{' '}
                  {CATEGORY_GROUPS[item.direction].find((g) => g.id === groupOf(item.base_category))?.label}
                </Text>
              </View>
              {!item.is_active && <Tag label="Nonaktif" severity="secondary" />}
            </View>
            <View style={common.chips}>
              <Button small variant="secondary" title="Ubah" onPress={() => setEditing(item)} />
              <Button
                small
                variant={item.is_active ? 'danger' : 'outline'}
                title={item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                onPress={() => toggle(item)}
              />
            </View>
          </Card>
        ))}
      </Screen>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
      {editing && (
        <CategoryFormSheet
          category={editing === 'new' ? undefined : editing}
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
