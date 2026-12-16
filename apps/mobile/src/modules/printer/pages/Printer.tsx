import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { connectPrinter, print, scanPrinters, type Printer } from '../utils/ble';
import { testReceipt } from '../utils/escpos';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';

export default function PrinterTest() {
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
    <View style={common.screen}>
      <Text accessibilityLiveRegion="polite" style={common.message}>{message}</Text>
      {busy && <ActivityIndicator />}
      <FlatList
        data={printers}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => connect(item)} style={common.row}>
            <Text>{item.name}{connected?.id === item.id ? ' (terhubung)' : ''}</Text>
          </Pressable>
        )}
      />
      <Button title="Cari printer" disabled={busy} onPress={scan} />
      <Button title="Cetak struk uji" disabled={busy || !connected} onPress={testPrint} />
    </View>
  );
}
