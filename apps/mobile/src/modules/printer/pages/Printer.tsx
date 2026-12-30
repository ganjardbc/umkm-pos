import { useState, type ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

import { connectedPrinter, connectPrinter, print, scanPrinters, type Printer } from '../utils/ble';
import { testReceipt } from '../utils/escpos';
import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Loading } from '../../../components/Loading';
import { Tabs } from '../../../components/Tabs';
import { PrinterGuide } from '../components/PrinterGuide';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { common } from '../../../styles/common';

type Notice = ComponentProps<typeof AlertInfo>;

const IDLE: Notice = { severity: 'info', icon: 'info', title: 'Belum terhubung', description: 'Nyalakan printer dan Bluetooth, lalu tekan "Cari printer".' };
const ready = (printer: Printer): Notice => ({ severity: 'success', icon: 'check', title: `Terhubung ke ${printer.name}`, description: 'Siap mencetak struk. Coba "Cetak struk uji".' });

export default function PrinterTest() {
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [connected, setConnected] = useState<Printer | null>(connectedPrinter);
  const [tab, setTab] = useState<'connect' | 'guide'>('connect');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(() => (connected ? ready(connected) : IDLE));
  const [progress, setProgress] = useState('');

  const run = async (label: string, task: () => Promise<Notice>) => {
    setBusy(true);
    setProgress(label);
    try {
      setNotice(await task());
    } catch (error) {
      const description = error instanceof Error ? error.message : String(error);
      setNotice({ severity: 'danger', icon: 'ban', title: 'Gagal', description });
    } finally {
      setBusy(false);
    }
  };

  const scan = () =>
    run('Mencari...', async () => {
      setPrinters([]);
      let count = 0;
      await scanPrinters((found) => {
        count += 1;
        setPrinters((list) => (list.some((p) => p.id === found.id) ? list : [...list, found]));
      });
      return count
        ? { severity: 'info', icon: 'info', title: 'Pilih printer', description: 'Tekan nama printer Anda di daftar bawah.' }
        : { severity: 'warn', icon: 'info', title: 'Printer tidak ditemukan', description: 'Pastikan printer menyala dan dekat, lalu cari lagi. Lihat tab Panduan.' };
    });

  const connect = (printer: Printer) =>
    run(`Menghubungkan ${printer.name}...`, async () => {
      setConnected(null);
      await connectPrinter(printer);
      setConnected(printer);
      return ready(printer);
    });

  const testPrint = () =>
    run('Mencetak...', async () => {
      await print(testReceipt(new Date().toLocaleString('id-ID')));
      return { severity: 'success', icon: 'check', title: 'Terkirim ke printer', description: 'Kalau tidak ada yang keluar, lihat tab Panduan.' };
    });

  return (
    <Screen
      title="Printer"
      footer={
        tab === 'connect' ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title="Cetak struk uji" variant="outline" disabled={busy || !connected} onPress={testPrint} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Cari printer" disabled={busy} onPress={scan} />
            </View>
          </View>
        ) : undefined
      }
    >
      <Tabs
        items={[{ value: 'connect', label: 'Hubungkan' }, { value: 'guide', label: 'Panduan' }]}
        selected={tab}
        onSelect={setTab}
      />
      {tab === 'guide' ? (
        <PrinterGuide />
      ) : (
        <>
          {!busy && (
            <View accessibilityLiveRegion="polite">
              <AlertInfo {...notice} />
            </View>
          )}
          {busy && <Loading label={progress} />}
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
        </>
      )}
    </Screen>
  );
}
