import { useState } from 'react';
import { Text } from 'react-native';

import { Button } from '../../../components/Button';
import { showConfirm } from '../../../components/ConfirmDialog';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { ApiError, lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';

/** Mirrors the web's /settings/deactivate-account. */
export default function DeactivateAccount() {
  const { request, endSession } = useAuth();
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const deactivate = async () => {
    setBusy(true);
    setError('');
    try {
      await request('/settings/account/deactivate', { method: 'POST', body: { password, reason: reason.trim() || undefined } });
      await endSession('Akun sudah dinonaktifkan.');
    } catch (e) {
      if (lostAnswer(e)) setError('Jawaban server tidak diterima. Akun mungkin sudah nonaktif.');
      else setError(e instanceof ApiError && e.status === 400 ? 'Kata sandi salah.' : e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const confirm = () =>
    showConfirm({
      title: 'Nonaktifkan Akun?',
      message: 'Anda langsung keluar dan tidak bisa masuk lagi sampai diaktifkan pengguna lain.',
      confirmText: 'Nonaktifkan',
      tone: 'danger',
      onConfirm: deactivate,
    });

  return (
    <Screen title="Nonaktifkan Akun" footer={<Button title="Nonaktifkan Akun" variant="danger" disabled={busy || !password} onPress={confirm} />}>
      <LoadingOverlay visible={busy} label="Memproses..." />
      <Text style={common.message}>Hanya pengguna lain yang berhak mengelola pengguna bisa mengaktifkan akun ini lagi. Jika Anda satu-satunya pemilik, akses ke usaha ini hilang.</Text>
      <Field label="Kata Sandi" secureTextEntry autoCapitalize="none" value={password} onChangeText={setPassword} />
      <Field label="Alasan (opsional)" maxLength={500} value={reason} onChangeText={setReason} />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Screen>
  );
}
