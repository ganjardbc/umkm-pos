import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from 'react-native';

import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { ApiError } from '../../../services/api';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';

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
      <ScrollView contentContainerStyle={common.authScreen} keyboardShouldPersistTaps="handled">
        <LoadingOverlay visible={busy} />
        <Card style={{ paddingVertical: 32, gap: 16 }}>
          <Image
            accessibilityLabel="insell.id"
            resizeMode="contain"
            source={require('../../../../assets/insell-logo.png')}
            style={common.logo}
          />
          {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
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
          {!!error && <ErrorText assertive>{error}</ErrorText>}
          <Button title={busy ? 'Memproses...' : 'Masuk'} disabled={busy || !email || !password} onPress={submit} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/register')} style={{ alignItems: 'center', paddingVertical: 4 }}>
            <Text style={common.muted}>
              Belum punya akun? <Text style={{ color: colors.primary, fontWeight: '600' }}>Daftar</Text>
            </Text>
          </Pressable>
          <Text style={common.version}>Versi {Constants.expoConfig?.version}</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
