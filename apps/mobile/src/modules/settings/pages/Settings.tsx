import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';

export default function Menu() {
  const { session, outlet, signOut } = useAuth();
  if (!session || !outlet) return null;

  return (
    <View style={common.screen}>
      <Text accessibilityRole="header" style={common.title}>{outlet.name}</Text>
      <Text style={common.message}>
        {session.userName} ({outlet.role}) · {session.merchantName}
      </Text>
      {session.outlets.length > 1 && <Button title="Ganti outlet" onPress={() => router.push('/outlets')} />}
      <Button title="Printer" onPress={() => router.push('/printer')} />
      <Button title="Keluar" onPress={signOut} />
    </View>
  );
}
