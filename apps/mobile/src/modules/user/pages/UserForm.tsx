import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '../../../components/Button';
import { ChoiceRow } from '../../../components/ChoiceRow';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { ApiError, lostAnswer } from '../../../services/api';
import { userError, type UserValues } from '../helpers/form';

const EMPTY: UserValues = { username: '', name: '', email: '', password: '', is_active: true };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** /users/new and /users/edit/[id]. The photo is changed on the detail page. */
export default function UserForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session, request, renameUser } = useAuth();
  const [values, setValues] = useState<UserValues | null>(id ? null : EMPTY);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const self = id === session?.userId;

  const load = () => {
    if (!id) return;
    setLoadError('');
    request<Pick<UserValues, 'name' | 'email' | 'is_active'>>(`/users/${id}`)
      .then((u) => setValues({ ...EMPTY, name: u.name, email: u.email, is_active: u.is_active }))
      .catch((e) => setLoadError(message(e)));
  };

  useEffect(load, [id]);

  const set = (change: Partial<UserValues>) => setValues((v) => v && { ...v, ...change });
  const ready = !!values?.name.trim() && !!values.email.trim() && (!!id || (!!values.username && !!values.password));

  const save = async () => {
    if (!values) return;
    const invalid = userError(values, !!id);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    const body = { name: values.name.trim(), email: values.email.trim(), is_active: values.is_active };
    try {
      if (id) {
        await request(`/users/${id}`, { method: 'PATCH', body });
        if (self) await renameUser(body.name);
        router.back();
      } else {
        const created = await request<{ id: string }>('/users', { method: 'POST', body: { ...body, username: values.username, password: values.password } });
        router.replace(`/users/${created.id}`);
      }
    } catch (e) {
      if (!id && lostAnswer(e)) setError('Jawaban server tidak diterima. Cek daftar pengguna: akun mungkin sudah tersimpan.');
      else setError(e instanceof ApiError && e.status === 409 ? 'Username atau email sudah dipakai.' : message(e));
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen title={id ? 'Ubah Pengguna' : 'Tambah Pengguna'} footer={values && <Button title="Simpan" disabled={busy || !ready} onPress={save} />}>
        {!!loadError && <ErrorRetry message={`Gagal memuat. ${loadError}`} onRetry={load} />}
        {!values && !loadError && <Loading />}
        {values && (
          <>
            {!id && <Field label="Username" autoCapitalize="none" autoCorrect={false} maxLength={120} value={values.username} onChangeText={(username) => set({ username })} />}
            <Field label="Nama" autoCorrect={false} maxLength={150} value={values.name} onChangeText={(name) => set({ name })} />
            <Field label="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={150} value={values.email} onChangeText={(email) => set({ email })} />
            {!id && <Field label="Password" secureTextEntry autoCapitalize="none" value={values.password} onChangeText={(password) => set({ password })} />}
            {!self && <ChoiceRow multiple checked={values.is_active} onPress={() => set({ is_active: !values.is_active })}>Pengguna aktif</ChoiceRow>}
            {!!error && <ErrorText assertive>{error}</ErrorText>}
          </>
        )}
      </Screen>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
    </View>
  );
}
