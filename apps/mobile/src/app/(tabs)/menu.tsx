import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { Button, styles } from '../../ui';

export default function Menu() {
  const { session, outlet, signOut } = useAuth();
  if (!session || !outlet) return null;

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>{outlet.name}</Text>
      <Text style={styles.message}>
        {session.userName} ({outlet.role}) · {session.merchantName}
      </Text>
      {session.outlets.length > 1 && <Button title="Ganti outlet" onPress={() => router.push('/outlets')} />}
      <Button title="Printer" onPress={() => router.push('/printer')} />
      <Button title="Keluar" onPress={signOut} />
    </View>
  );
}
