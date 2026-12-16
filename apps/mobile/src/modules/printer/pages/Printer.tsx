import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { connectPrinter, print, scanPrinters, type Printer } from '../utils/ble';
import { testReceipt } from '../utils/escpos';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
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
    <Screen title="Printer">
      {!busy && <Text accessibilityLiveRegion="polite" style={common.message}>{message}</Text>}
      {busy && <Loading label={message} />}
      {printers.map((item) => (
        <Pressable key={item.id} accessibilityRole="button" disabled={busy} onPress={() => connect(item)}>
          <Card>
            <View style={common.between}>
              <Text style={common.productName}>{item.name}</Text>
              {connected?.id === item.id && <Tag label="Terhubung" severity="success" />}
            </View>
          </Card>
        </Pressable>
      ))}
      <Button title="Cari printer" disabled={busy} onPress={scan} />
      <Button title="Cetak struk uji" variant="outline" disabled={busy || !connected} onPress={testPrint} />
    </Screen>
  );
}
