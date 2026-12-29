import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Field } from '../../../components/Field';
import { Screen } from '../../../components/Screen';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { getOwnMerchant } from '../services/api';

export default function EditMerchant() {
  const { request, renameMerchant } = useAuth();
  const [id, setId] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoadError('');
    getOwnMerchant(request)
      .then((m) => {
        setId(m.id);
        setForm({ name: m.name, phone: m.phone ?? '', address: m.address ?? '' });
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(load, []);

  const save = async () => {
    // Same required fields as the web form.
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
      return setError('Nama, nomor telepon, dan alamat wajib diisi.');
    }
    setError('');
    setSaving(true);
    try {
      await request(`/merchants/${id}`, { method: 'PATCH', body: form });
      await renameMerchant(form.name);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChangeText: (value: string) => setForm((f) => ({ ...f, [key]: value })),
  });

  return (
    <Screen
      title="Edit Merchant"
      footer={id ? <Button title={saving ? 'Menyimpan…' : 'Simpan'} disabled={saving} onPress={save} /> : undefined}
    >
      <LoadingOverlay visible={saving} label="Menyimpan..." />
      {!!loadError && <ErrorRetry message={`Gagal memuat merchant. ${loadError}`} onRetry={load} />}
      {!id && !loadError && <Loading />}
      {!!id && (
        <>
          <Field label="Nama Merchant" autoCorrect={false} maxLength={150} {...field('name')} />
          <Field label="Nomor Telepon" maxLength={50} keyboardType="phone-pad" {...field('phone')} />
          <Field label="Alamat" autoCorrect={false} multiline {...field('address')} />
          {!!error && <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text>}
        </>
      )}
    </Screen>
  );
}
