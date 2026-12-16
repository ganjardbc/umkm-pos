import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '../lib/auth';
import { Button, styles } from '../ui';

const CAPABILITIES = [
  ['shift.create', 'Buka kasir'],
  ['transaction.create', 'Membuat transaksi'],
  ['transaction.discount', 'Memberi diskon'],
  ['transaction.cancel', 'Membatalkan transaksi'],
] as const;

// Placeholder home until the cashier screens of tahap 3.
export default function Home() {
  const { session, outlet, signOut, request } = useAuth();

  // Catches an expired or deactivated session at launch: request() signs out on 401.
  useEffect(() => {
    request('/auth/profile').catch(() => {});
  }, []);
  if (!session || !outlet) return null;

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>{outlet.name}</Text>
      <Text style={styles.message}>
        {session.userName} ({outlet.role}) · {session.merchantName}
      </Text>
      {CAPABILITIES.map(([code, label]) => (
        <Text key={code} style={styles.message}>
          {label}: {outlet.permissions.includes(code) ? 'boleh' : 'tidak'}
        </Text>
      ))}
      {session.outlets.length > 1 && (
        <Button title="Ganti outlet" onPress={() => router.push('/outlets')} />
      )}
      <Button title="Uji printer" onPress={() => router.push('/printer')} />
      <Button title="Keluar" onPress={signOut} />
    </View>
  );
}
