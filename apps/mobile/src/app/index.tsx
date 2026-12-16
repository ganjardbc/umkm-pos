import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '../lib/auth';
import { ProductList } from '../ProductList';
import { ShiftGate } from '../ShiftGate';
import { styles } from '../ui';

export default function Cashier() {
  const { outlet, request } = useAuth();

  // Catches an expired or deactivated session at launch: request() signs out on 401.
  useEffect(() => {
    request('/auth/profile').catch(() => {});
  }, []);

  if (!outlet) return null;
  const canSell = ['transaction.create', 'product.read'].every((code) => outlet.permissions.includes(code));

  return (
    <>
      <Stack.Screen
        options={{
          title: outlet.name,
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={() => router.push('/menu')} style={{ padding: 8 }}>
              <Text style={styles.message}>Menu</Text>
            </Pressable>
          ),
        }}
      />
      {canSell ? (
        <ShiftGate key={outlet.id}>
          <ProductList />
        </ShiftGate>
      ) : (
        <View style={[styles.screen, styles.center]}>
          <Text style={styles.message}>Akunmu tidak punya izin berjualan di outlet ini.</Text>
        </View>
      )}
    </>
  );
}
