import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import {
  buildRegisterPayload,
  generateSlug,
  validateMerchantStep,
  validateOutletStep,
  validateUserStep,
  type RegisterForm,
} from '../helpers/register';

const STEPS = ['Pengguna', 'Merchant', 'Outlet'] as const;

const INITIAL: RegisterForm = {
  name: '',
  email: '',
  password: '',
  merchantName: '',
  merchantSlug: '',
  merchantPhone: '',
  merchantAddress: '',
  outletName: '',
  outletSlug: '',
  outletLocation: '',
};

// Mirrors the web's /auth/register (3-step registration).
export default function Register() {
  const { register } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<RegisterForm>(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterForm, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof RegisterForm>(key: K, value: RegisterForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const nextFromUser = () => {
    const found = validateUserStep(form);
    setErrors(found);
    if (!Object.keys(found).length) setStep(2);
  };

  const nextFromMerchant = () => {
    const found = validateMerchantStep(form);
    setErrors(found);
    if (!Object.keys(found).length) setStep(3);
  };

  const submit = async () => {
    const found = validateOutletStep(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setSubmitError('');
    try {
      await register(buildRegisterPayload(form));
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={common.authScreen} keyboardShouldPersistTaps="handled">
        <LoadingOverlay visible={busy} label="Mendaftarkan akun..." />
        <Card style={{ paddingVertical: 28, gap: 16 }}>
          <Image
            accessibilityLabel="insell.id"
            resizeMode="contain"
            source={require('../../../../assets/insell-logo.png')}
            style={common.logo}
          />

          <View style={styles.stepper}>
            {STEPS.map((label, i) => {
              const num = (i + 1) as 1 | 2 | 3;
              const active = step === num;
              const done = step > num;
              return (
                <View key={label} style={styles.stepItem}>
                  <View style={[styles.dot, (active || done) && styles.dotActive]}>
                    <Text style={[styles.dotText, (active || done) && { color: colors.white }]}>{num}</Text>
                  </View>
                  <Text style={[styles.stepLabel, active && { color: colors.primary, fontWeight: '700' }]}>{label}</Text>
                </View>
              );
            })}
          </View>

          {step === 1 && (
            <>
              <Field
                label="Nama Lengkap"
                autoComplete="name"
                editable={!busy}
                placeholder="John Doe"
                value={form.name}
                onChangeText={(v) => set('name', v)}
              />
              {!!errors.name && <ErrorText>{errors.name}</ErrorText>}
              <Field
                label="Email"
                autoCapitalize="none"
                autoComplete="email"
                editable={!busy}
                keyboardType="email-address"
                placeholder="john@example.com"
                value={form.email}
                onChangeText={(v) => set('email', v)}
              />
              {!!errors.email && <ErrorText>{errors.email}</ErrorText>}
              <Field
                label="Kata Sandi"
                autoCapitalize="none"
                autoComplete="new-password"
                editable={!busy}
                placeholder="Min. 6 karakter"
                secureTextEntry
                value={form.password}
                onChangeText={(v) => set('password', v)}
                onSubmitEditing={nextFromUser}
              />
              {!!errors.password && <ErrorText>{errors.password}</ErrorText>}
              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button title="Batal" variant="secondary" disabled={busy} onPress={() => router.back()} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Lanjut" disabled={busy} onPress={nextFromUser} />
                </View>
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Field
                label="Nama Merchant"
                editable={!busy}
                placeholder="Toko Saya"
                value={form.merchantName}
                onChangeText={(v) => {
                  setForm((prev) => ({ ...prev, merchantName: v, merchantSlug: generateSlug(v) }));
                  setErrors((prev) => ({ ...prev, merchantName: undefined, merchantSlug: undefined }));
                }}
              />
              {!!errors.merchantName && <ErrorText>{errors.merchantName}</ErrorText>}
              <Field
                label="Slug Merchant"
                editable={false}
                placeholder="toko-saya"
                value={form.merchantSlug}
              />
              {!!errors.merchantSlug && <ErrorText>{errors.merchantSlug}</ErrorText>}
              <Field
                label="Nomor Telepon (Opsional)"
                editable={!busy}
                keyboardType="phone-pad"
                placeholder="08123456789"
                value={form.merchantPhone}
                onChangeText={(v) => set('merchantPhone', v)}
              />
              <Field
                label="Alamat (Opsional)"
                editable={!busy}
                multiline
                placeholder="Jl. Ahmad Yani No. 123"
                value={form.merchantAddress}
                onChangeText={(v) => set('merchantAddress', v)}
              />
              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button title="Kembali" variant="secondary" disabled={busy} onPress={() => setStep(1)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Lanjut" disabled={busy} onPress={nextFromMerchant} />
                </View>
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <Field
                label="Nama Outlet"
                editable={!busy}
                placeholder="Cabang Utama"
                value={form.outletName}
                onChangeText={(v) => {
                  setForm((prev) => ({ ...prev, outletName: v, outletSlug: generateSlug(v) }));
                  setErrors((prev) => ({ ...prev, outletName: undefined, outletSlug: undefined }));
                }}
              />
              {!!errors.outletName && <ErrorText>{errors.outletName}</ErrorText>}
              <Field
                label="Slug Outlet"
                editable={false}
                placeholder="cabang-utama"
                value={form.outletSlug}
              />
              {!!errors.outletSlug && <ErrorText>{errors.outletSlug}</ErrorText>}
              <Field
                label="Lokasi (Opsional)"
                editable={!busy}
                multiline
                placeholder="Jl. Sudirman No. 1"
                value={form.outletLocation}
                onChangeText={(v) => set('outletLocation', v)}
              />
              {!!submitError && <ErrorText assertive>{submitError}</ErrorText>}
              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button title="Kembali" variant="secondary" disabled={busy} onPress={() => setStep(2)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title={busy ? 'Memproses...' : 'Daftar'} disabled={busy} onPress={submit} />
                </View>
              </View>
            </>
          )}

          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.link}>
            <Text style={common.muted}>
              Sudah punya akun? <Text style={{ color: colors.primary, fontWeight: '600' }}>Masuk</Text>
            </Text>
          </Pressable>
          <Text style={common.version}>Versi {Constants.expoConfig?.version}</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  stepItem: { flex: 1, alignItems: 'center', gap: 4 },
  dot: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotActive: { backgroundColor: colors.primary },
  dotText: { fontSize: font.label, fontWeight: '700', color: colors.primary },
  stepLabel: { fontSize: font.caption, color: colors.muted },
  actions: { flexDirection: 'row', gap: 10 },
  link: { alignItems: 'center', paddingVertical: 4 },
});
