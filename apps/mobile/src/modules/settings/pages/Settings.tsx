import { router } from 'expo-router';
import { Text } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';

export default function Menu() {
  const { session, outlet, signOut } = useAuth();
  if (!session || !outlet) return null;

  return (
    <Screen title="Lainnya">
      <Card>
        <Text style={common.title}>{outlet.name}</Text>
        <Text style={common.message}>
          {session.userName} ({outlet.role}) · {session.merchantName}
        </Text>
      </Card>
      {session.outlets.length > 1 && <Button title="Ganti outlet" variant="outline" onPress={() => router.push('/outlets')} />}
      <Button title="Printer" variant="outline" onPress={() => router.push('/printer')} />
      <Button title="Keluar" variant="danger" onPress={signOut} />
    </Screen>
  );
}
