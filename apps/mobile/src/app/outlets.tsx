import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { useAuth } from '../lib/auth';
import { Button, styles } from '../ui';

export default function Outlets() {
  const { session, outlet, selectOutlet, signOut } = useAuth();
  const picked = useRef('');

  // Navigate only once the choice is committed: until then the guard on '/' is still closed.
  useEffect(() => {
    if (picked.current && outlet?.id === picked.current) router.dismissTo('/');
  }, [outlet?.id]);

  const choose = async (id: string) => {
    // Re-picking the active outlet changes nothing for the effect to react to.
    if (id === outlet?.id) return router.dismissTo('/');
    picked.current = id;
    await selectOutlet(id);
  };

  return (
    <View style={styles.screen}>
      <FlatList
        data={session?.outlets}
        keyExtractor={(o) => o.id}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => choose(item.id)} style={styles.row}>
            <Text style={styles.message}>{item.name}</Text>
            <Text>{item.role}</Text>
          </Pressable>
        )}
      />
      <Button title="Keluar" onPress={signOut} />
    </View>
  );
}
