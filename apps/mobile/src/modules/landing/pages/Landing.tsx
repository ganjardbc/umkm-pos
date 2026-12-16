import { router } from 'expo-router';
import { Image, ScrollView, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { colors } from '../../../styles/theme';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';
import { Tag } from '../../../components/Tag';
import { PRODUCT_CREATE, USER_CREATE } from '../services/rbac';
import { PRODUCT_READ, SELL } from '../../cashier/services/rbac';

// Mirrors the web's /landing. Adding products and staff is only possible on the web.
export default function Home() {
  const { outlet } = useAuth();
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const steps = [
    { show: can(PRODUCT_CREATE), title: 'Tambah produk pertama', description: 'Isi nama, harga, dan stok awal. Stok bisa diubah kapan saja.' },
    { show: can(USER_CREATE), title: 'Tambah staf', description: 'Buat akun kasir dan atur perannya per outlet.' },
    {
      show: can(SELL) && can(PRODUCT_READ),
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
        source={require('../../../../assets/insell-logo.png')}
        style={common.logoSmall}
      />
      <Text style={[common.muted, { textAlign: 'center', marginBottom: 12 }]}>The simple point of sale for UMKM.</Text>
      {steps.length > 0 && <Text style={[common.productName, { textAlign: 'center' }]}>Langkah awal</Text>}
      {steps.map((step, i) => (
        <View key={step.title} style={[common.card, common.stepCard]}>
          <View style={common.stepNumber}>
            <Text style={common.avatarText}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={common.productName}>{step.title}</Text>
            <Text style={common.muted}>{step.description}</Text>
            {step.action ? <Button small title="Buka Kasir" onPress={step.action} /> : <Tag label="Lewat web" severity="secondary" />}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
