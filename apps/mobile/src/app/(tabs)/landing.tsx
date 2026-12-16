import { router } from 'expo-router';
import { Image, ScrollView, Text, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { colors } from '../../theme';
import { Button, styles, Tag } from '../../ui';

// Mirrors the web's /landing. Adding products and staff is only possible on the web.
export default function Home() {
  const { outlet } = useAuth();
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const steps = [
    { show: can('product.create'), title: 'Tambah produk pertama', description: 'Isi nama, harga, dan stok awal. Stok bisa diubah kapan saja.' },
    { show: can('user.create'), title: 'Tambah staf', description: 'Buat akun kasir dan atur perannya per outlet.' },
    {
      show: can('transaction.create') && can('product.read'),
      title: 'Buat transaksi pertama',
      description: 'Buka kasir, pilih produk, lalu bayar.',
      action: () => router.navigate('/cashier'),
    },
  ].filter((step) => step.show);

  return (
    <ScrollView style={{ backgroundColor: colors.appBg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 16, gap: 10 }}>
      <Image
        accessibilityLabel="insell.id"
        resizeMode="contain"
        source={require('../../../assets/insell-logo.png')}
        style={styles.logoSmall}
      />
      <Text style={[styles.muted, { textAlign: 'center', marginBottom: 12 }]}>The simple point of sale for UMKM.</Text>
      {steps.length > 0 && <Text style={[styles.productName, { textAlign: 'center' }]}>Langkah awal</Text>}
      {steps.map((step, i) => (
        <View key={step.title} style={[styles.card, styles.stepCard]}>
          <View style={styles.stepNumber}>
            <Text style={styles.avatarText}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.productName}>{step.title}</Text>
            <Text style={styles.muted}>{step.description}</Text>
            {step.action ? <Button small title="Buka Kasir" onPress={step.action} /> : <Tag label="Lewat web" severity="secondary" />}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
