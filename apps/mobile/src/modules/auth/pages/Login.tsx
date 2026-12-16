import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { ApiError } from '../../../services/api';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { PageTitle } from '../../../components/PageTitle';
import { common } from '../../../styles/common';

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
        <View style={common.card}>
          <Image
            accessibilityLabel="insell.id"
            resizeMode="contain"
            source={require('../../../../assets/insell-logo.png')}
            style={common.logo}
          />
          <PageTitle title="Masuk" />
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
          {!!error && <Text accessibilityLiveRegion="assertive" style={common.error}>{error}</Text>}
          <Button title={busy ? 'Memproses...' : 'Masuk'} disabled={busy || !email || !password} onPress={submit} />
          <Button title="Uji printer" variant="text" onPress={() => router.push('/printer')} />
          <Text style={common.version}>Versi {Constants.expoConfig?.version}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
