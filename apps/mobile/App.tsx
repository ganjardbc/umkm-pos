import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { connectPrinter, print, scanPrinters, type Printer } from './src/printer/ble';
import { testReceipt } from './src/printer/escpos';

// Tahap 0: proves BLE printing on real phones. Replaced by the cashier screens in tahap 2.
export default function App() {
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [connected, setConnected] = useState<Printer | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Nyalakan printer, lalu cari.');

  const run = async (label: string, task: () => Promise<string>) => {
    setBusy(true);
    setMessage(label);
    try {
      setMessage(await task());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const scan = () =>
    run('Mencari...', async () => {
      setPrinters([]);
      setConnected(null);
      await scanPrinters((found) =>
        setPrinters((list) => (list.some((p) => p.id === found.id) ? list : [...list, found])),
      );
      return 'Pilih printer.';
    });

  const connect = (printer: Printer) =>
    run(`Menghubungkan ${printer.name}...`, async () => {
      setConnected(null);
      await connectPrinter(printer.id);
      setConnected(printer);
      return `Terhubung ke ${printer.name}.`;
    });

  const testPrint = () =>
    run('Mencetak...', async () => {
      await print(testReceipt(new Date().toLocaleString('id-ID')));
      return 'Terkirim ke printer.';
    });

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>Uji Printer</Text>
      <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
      {busy && <ActivityIndicator />}
      <FlatList
        data={printers}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => connect(item)} style={styles.row}>
            <Text>{item.name}{connected?.id === item.id ? ' (terhubung)' : ''}</Text>
          </Pressable>
        )}
      />
      <Pressable accessibilityRole="button" disabled={busy} onPress={scan} style={styles.button}>
        <Text style={styles.buttonText}>Cari printer</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy || !connected}
        onPress={testPrint}
        style={[styles.button, !connected && styles.disabled]}
      >
        <Text style={styles.buttonText}>Cetak struk uji</Text>
      </Pressable>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24, paddingTop: 72, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  message: { fontSize: 16 },
  row: { paddingVertical: 16, borderBottomWidth: 1, borderColor: '#ddd' },
  button: { backgroundColor: '#111', borderRadius: 8, padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
