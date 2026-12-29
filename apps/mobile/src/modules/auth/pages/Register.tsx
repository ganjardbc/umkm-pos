import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Icon } from '../../../components/Icon';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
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

const STEPS = [
  { title: 'Buat akun Anda', hint: 'Dipakai untuk masuk ke aplikasi.' },
  { title: 'Kenalkan toko Anda', hint: 'Nama ini tampil di struk.' },
  { title: 'Cabang pertama', hint: 'Tempat Anda berjualan. Bisa ditambah nanti.' },
] as const;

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
  const insets = useSafeAreaInsets();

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
      const message = e instanceof Error ? e.message : String(e);
      // The slug is made from the name, so the name is what the user can change.
      if (message === 'Merchant slug already exists') {
        setErrors({ merchantName: 'Nama toko ini sudah dipakai. Ubah sedikit namanya.' });
        setStep(2);
      } else {
        setSubmitError(message === 'Email already registered' ? 'Email ini sudah terdaftar. Silakan masuk.' : message);
      }
      setBusy(false);
    }
  };

  const { title, hint } = STEPS[step - 1];
  const next = [nextFromUser, nextFromMerchant, submit][step - 1];
  const back = () => (step === 1 ? router.back() : setStep(step === 3 ? 2 : 1));

  return (
    <View style={common.fill}>
      <LoadingOverlay visible={busy} label="Mendaftarkan akun..." />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kembali" disabled={busy} hitSlop={8} onPress={back} style={styles.back}>
            <Icon name="chevronLeft" size={18} color={colors.text} />
          </Pressable>
          <Image accessibilityLabel="insell.id" resizeMode="contain" source={require('../../../../assets/insell-logo.png')} style={styles.logo} />
          <Text style={styles.count}>{step}/{STEPS.length}</Text>
        </View>
        <View style={styles.progress}>
          {STEPS.map((s, i) => (
            <View key={s.title} style={[styles.bar, i < step && styles.barOn]} />
          ))}
        </View>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>

      {/* A new step starts at the top. */}
      <Screen
        key={step}
        footer={
          <>
            {!!submitError && step === 3 && <ErrorText assertive>{submitError}</ErrorText>}
            <Button title={step < 3 ? 'Lanjut' : busy ? 'Memproses...' : 'Daftar'} disabled={busy} onPress={next} />
            {step === 1 && (
              <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.link}>
                <Text style={common.muted}>
                  Sudah punya akun? <Text style={{ color: colors.primary, fontWeight: '600' }}>Masuk</Text>
                </Text>
              </Pressable>
            )}
          </>
        }
      >
          {step === 1 && (
            <>
              <Field
                error={errors.name}
                label="Nama Lengkap"
                autoComplete="name"
                editable={!busy}
                placeholder="John Doe"
                value={form.name}
                onChangeText={(v) => set('name', v)}
              />
              <Field
                error={errors.email}
                label="Email"
                autoCapitalize="none"
                autoComplete="email"
                editable={!busy}
                keyboardType="email-address"
                placeholder="john@example.com"
                value={form.email}
                onChangeText={(v) => set('email', v)}
              />
              <Field
                error={errors.password}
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
            </>
          )}

          {step === 2 && (
            <>
              <Field
                error={errors.merchantName ?? errors.merchantSlug}
                label="Nama Merchant"
                editable={!busy}
                placeholder="Toko Saya"
                value={form.merchantName}
                onChangeText={(v) => {
                  setForm((prev) => ({ ...prev, merchantName: v, merchantSlug: generateSlug(v) }));
                  setErrors((prev) => ({ ...prev, merchantName: undefined, merchantSlug: undefined }));
                }}
              />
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
            </>
          )}

          {step === 3 && (
            <>
              <Field
                error={errors.outletName ?? errors.outletSlug}
                label="Nama Outlet"
                editable={!busy}
                placeholder="Cabang Utama"
                value={form.outletName}
                onChangeText={(v) => {
                  setForm((prev) => ({ ...prev, outletName: v, outletSlug: generateSlug(v) }));
                  setErrors((prev) => ({ ...prev, outletName: undefined, outletSlug: undefined }));
                }}
              />
              <Field
                label="Lokasi (Opsional)"
                editable={!busy}
                multiline
                placeholder="Jl. Sudirman No. 1"
                value={form.outletLocation}
                onChangeText={(v) => set('outletLocation', v)}
              />
            </>
          )}

      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 14, gap: 6, backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.divider },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, justifyContent: 'center' },
  logo: { width: 100, height: 40 },
  count: { width: 40, textAlign: 'right', fontSize: font.label, fontWeight: '600', color: colors.muted },
  progress: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  bar: { flex: 1, height: 4, borderRadius: radius.full, backgroundColor: colors.primary50 },
  barOn: { backgroundColor: colors.primary },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  hint: { fontSize: font.body, color: colors.muted },
  link: { alignItems: 'center', paddingVertical: 4 },
});
