import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, TextInput } from 'react-native';

import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button, styles } from '../ui';

export default function Login() {
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      const wrongLogin = e instanceof ApiError && e.status === 401;
      setError(wrongLogin ? 'Email atau kata sandi salah.' : e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, styles.center]}
    >
      {!!notice && <Text accessibilityLiveRegion="polite" style={styles.message}>{notice}</Text>}
      <TextInput
        accessibilityLabel="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onChangeText={setEmail}
        placeholder="Email"
        style={styles.input}
        value={email}
      />
      <TextInput
        accessibilityLabel="Kata sandi"
        autoComplete="current-password"
        onChangeText={setPassword}
        onSubmitEditing={submit}
        placeholder="Kata sandi"
        secureTextEntry
        style={styles.input}
        value={password}
      />
      {!!error && <Text accessibilityLiveRegion="assertive" style={styles.error}>{error}</Text>}
      <Button title={busy ? 'Memproses...' : 'Masuk'} disabled={busy || !email || !password} onPress={submit} />
      <Button title="Uji printer" onPress={() => router.push('/printer')} />
    </KeyboardAvoidingView>
  );
}
