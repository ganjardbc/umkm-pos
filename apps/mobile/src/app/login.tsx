import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button, Field, styles } from '../ui';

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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.authScreen} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Image
            accessibilityLabel="insell.id"
            resizeMode="contain"
            source={require('../../assets/insell-logo.png')}
            style={styles.logo}
          />
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.message}>{notice}</Text>}
          <Field
            label="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            value={email}
          />
          <Field
            label="Kata Sandi"
            autoCapitalize="none"
            autoComplete="current-password"
            onChangeText={setPassword}
            onSubmitEditing={submit}
            secureTextEntry
            value={password}
          />
          {!!error && <Text accessibilityLiveRegion="assertive" style={styles.error}>{error}</Text>}
          <Button title={busy ? 'Memproses...' : 'Masuk'} disabled={busy || !email || !password} onPress={submit} />
          <Button title="Uji printer" variant="text" onPress={() => router.push('/printer')} />
          <Text style={styles.version}>Versi {Constants.expoConfig?.version}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
