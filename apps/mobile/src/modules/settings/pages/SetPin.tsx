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
import { pinError } from '../helpers/account';

/** Mirrors the web's /settings/set-pin. Saving again replaces the PIN. */
export default function SetPin() {
  const { request } = useAuth();
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const invalid = pinError(pin, confirm);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    try {
      await request('/settings/pin', { method: 'PUT', body: { currentPassword: password, pin } });
      showAlert({ title: 'PIN disimpan', tone: 'success' });
      router.back();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 400 ? 'Kata sandi saat ini salah.' : e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Screen title="PIN Persetujuan" footer={<Button title="Simpan PIN" disabled={busy || !password || !pin || !confirm} onPress={save} />}>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
      <Text style={common.muted}>Dipakai untuk menyetujui pembatalan transaksi kasir. Hanya berlaku bila role Anda boleh menyetujui pembatalan.</Text>
      <Field label="Kata Sandi Saat Ini" secureTextEntry autoCapitalize="none" value={password} onChangeText={setPassword} />
      <Field label="PIN Baru (6 digit)" secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={setPin} />
      <Field label="Konfirmasi PIN" secureTextEntry keyboardType="number-pad" maxLength={6} value={confirm} onChangeText={setConfirm} />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Screen>
  );
}
