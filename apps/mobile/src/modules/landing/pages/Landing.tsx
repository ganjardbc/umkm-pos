import { router } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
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
    <Screen>
      <View style={[common.fill, common.center, { gap: 12 }]}>
        <Image
          accessibilityLabel="insell.id"
          resizeMode="contain"
          source={require('../../../../assets/insell-logo.png')}
          style={common.logoSmall}
        />
        <Text style={[common.muted, { textAlign: 'center', marginBottom: 12 }]}>The simple point of sale for UMKM.</Text>
        {steps.length > 0 && <Text style={[common.productName, { textAlign: 'center' }]}>Langkah awal</Text>}
        {steps.map((step, i) => (
          <View key={step.title} style={[common.card, common.stepCard, { alignItems: 'center' }]}>
            <View style={common.stepNumber}>
              <Text style={common.avatarText}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={common.productName}>{step.title}</Text>
              <Text style={common.muted}>{step.description}</Text>
            </View>
            {step.action ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Buka Kasir" onPress={step.action} style={common.round}>
                <Icon name="arrowRight" size={18} color={colors.primary} />
              </Pressable>
            ) : (
              // Not a button: this step can only be done on the web.
              <View accessible accessibilityRole="image" accessibilityLabel="Lewat web" style={[common.round, { borderColor: colors.divider }]}>
                <Icon name="globe" size={18} color={colors.faint} />
              </View>
            )}
          </View>
        ))}
      </View>
    </Screen>
  );
}
