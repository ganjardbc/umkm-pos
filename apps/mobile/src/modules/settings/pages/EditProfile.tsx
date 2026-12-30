import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { Button } from '../../../components/Button';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Field } from '../../../components/Field';
import { Screen } from '../../../components/Screen';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';

// Mirrors the web's /settings/edit-profile. Only the name is editable: the API stores no phone or bio,
// and the photo is changed on the menu screen.
export default function EditProfile() {
  const { request, renameUser } = useAuth();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoadError('');
    request<{ name: string; email: string }>('/auth/profile')
      .then((profile) => {
        setName(profile.name);
        setEmail(profile.email);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(load, []);

  const save = async () => {
    if (!name.trim()) return setError('Nama lengkap wajib diisi.');
    setError('');
    setSaving(true);
    try {
      await request('/settings/profile', { method: 'PUT', body: { name: name.trim() } });
      await renameUser(name.trim());
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  // Email is set together with the name, so it marks the profile as loaded.
  return (
    <Screen
      title="Ubah Profil"
      footer={email ? <Button title={saving ? 'Menyimpan…' : 'Simpan'} disabled={saving} onPress={save} /> : undefined}
    >
      <LoadingOverlay visible={saving} label="Menyimpan..." />
      {!!loadError && <ErrorRetry message={`Gagal memuat profil. ${loadError}`} onRetry={load} />}
      {!email && !loadError && <Loading />}
      {!!email && (
        <>
          <Field label="Nama Lengkap" maxLength={150} value={name} onChangeText={setName} />
          <Field label="Email" value={email} editable={false} />
          <Text style={common.muted}>Ganti email lewat tab Akun, menu Email.</Text>
          {!!error && <ErrorText>{error}</ErrorText>}
        </>
      )}
    </Screen>
  );
}
