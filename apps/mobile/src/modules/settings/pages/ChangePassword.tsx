import { useState } from 'react';
import { Text } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { ApiError, lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { passwordError } from '../helpers/account';

/** Mirrors the web's /settings/change-password. */
export default function ChangePassword() {
  const { request, endSession } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const invalid = passwordError(current, next, confirm);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    try {
      await request('/settings/password', { method: 'PUT', body: { currentPassword: current, newPassword: next, confirmPassword: confirm } });
      // The API revoked the refresh tokens; this device signs in again.
      await endSession('Kata sandi diubah. Silakan masuk lagi.');
    } catch (e) {
      if (lostAnswer(e)) setError('Jawaban server tidak diterima. Kata sandi mungkin sudah berubah: coba masuk dengan yang baru.');
      else setError(e instanceof ApiError && e.status === 400 ? 'Kata sandi saat ini salah.' : e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Screen title="Ganti Kata Sandi" footer={<Button title="Simpan" disabled={busy || !current || !next || !confirm} onPress={save} />}>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
      <Field label="Kata Sandi Saat Ini" secureTextEntry autoCapitalize="none" value={current} onChangeText={setCurrent} />
      <Field label="Kata Sandi Baru" secureTextEntry autoCapitalize="none" value={next} onChangeText={setNext} />
      <Field label="Konfirmasi Kata Sandi Baru" secureTextEntry autoCapitalize="none" value={confirm} onChangeText={setConfirm} />
      <Text style={common.muted}>Setelah disimpan, Anda perlu masuk lagi.</Text>
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Screen>
  );
}
