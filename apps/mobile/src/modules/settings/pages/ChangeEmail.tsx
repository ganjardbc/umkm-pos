import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Button } from '../../../components/Button';
import { showAlert } from '../../../components/ConfirmDialog';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { ApiError } from '../../../services/api';
import { common } from '../../../styles/common';

/** Mirrors the web's /settings/change-email: ask for a code, then confirm it. */
export default function ChangeEmail() {
  const { request } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const newEmail = email.trim();

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 409) setError('Email sudah dipakai.');
      else if (status === 400 && sent) setError('Kode salah atau kedaluwarsa.');
      else if (status === 429) setError('Tunggu satu menit sebelum meminta kode lagi.');
      else if (status === 503) setError('Email belum bisa dikirim. Coba lagi nanti.');
      else setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const sendCode = () => {
    if (!/^\S+@\S+\.\S+$/.test(newEmail)) return setError('Format email tidak valid.');
    run(async () => {
      await request('/settings/email/verify', { method: 'POST', body: { email: newEmail } });
      setSent(true);
    });
  };

  const confirm = () =>
    run(async () => {
      await request('/settings/email', { method: 'PUT', body: { newEmail, verificationCode: code } });
      showAlert({ title: 'Email diubah', message: `Masuk berikutnya pakai ${newEmail}.`, tone: 'success' });
      router.back();
    });

  return (
    <Screen
      title="Ganti Email"
      footer={
        sent ? (
          <Button title="Verifikasi" disabled={busy || !/^\d{6}$/.test(code)} onPress={confirm} />
        ) : (
          <Button title="Kirim Kode" disabled={busy || !newEmail} onPress={sendCode} />
        )
      }
    >
      <LoadingOverlay visible={busy} label="Mengirim..." />
      <Field label="Email Baru" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={150} editable={!sent} value={email} onChangeText={setEmail} />
      {sent && (
        <>
          <Text style={common.muted}>Masukkan 6 digit kode verifikasi untuk email tersebut.</Text>
          <Field label="Kode Verifikasi" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
          <Button small variant="secondary" title="Kirim ulang kode" disabled={busy} onPress={sendCode} />
          <Button small variant="secondary" title="Ganti alamat email" disabled={busy} onPress={() => { setSent(false); setCode(''); setError(''); }} />
        </>
      )}
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Screen>
  );
}
