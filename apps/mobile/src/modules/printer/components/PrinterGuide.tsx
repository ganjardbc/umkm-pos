import { Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Card } from '../../../components/Card';
import { common } from '../../../styles/common';

type Item = { title: string; description: string };

const STEPS: Item[] = [
  { title: 'Siapkan printer', description: 'Isi daya, pasang kertas thermal, lalu nyalakan. Dekatkan ke HP.' },
  { title: 'Nyalakan Bluetooth', description: 'Aktifkan Bluetooth di HP. Tidak perlu memasangkan (pairing) lewat pengaturan HP.' },
  { title: 'Cari printer', description: 'Buka tab Hubungkan, tekan "Cari printer", izinkan akses yang diminta, lalu tunggu sekitar 6 detik.' },
  { title: 'Pilih printer', description: 'Tekan nama printer di daftar sampai muncul tanda "Terhubung".' },
  { title: 'Cetak struk uji', description: 'Pastikan tulisan keluar utuh dan terbaca.' },
  { title: 'Cetak struk penjualan', description: 'Setelah transaksi, tekan "Cetak struk" di halaman struk.' },
];

const REQUIREMENTS: Item[] = [
  { title: 'Jenis printer', description: 'Printer thermal dengan Bluetooth Low Energy (BLE). Printer yang hanya Bluetooth klasik tidak akan bisa dipakai.' },
  { title: 'Ukuran kertas', description: 'Struk disusun untuk kertas 58 mm (32 karakter per baris). Di kertas 80 mm hasilnya tidak selebar kertas.' },
  { title: 'Izin di Android', description: 'Bluetooth (perangkat di sekitar) dan lokasi. Keduanya dipakai untuk menemukan printer.' },
];

const PROBLEMS: Item[] = [
  { title: 'Printer tidak muncul', description: 'Pastikan printer menyala dan dekat. Putuskan dari HP atau kasir lain yang sedang memakainya. Di Android, nyalakan juga Lokasi, lalu cari lagi.' },
  { title: 'Izin Bluetooth ditolak', description: 'Buka Pengaturan HP > Aplikasi > Insell Kasir > Izin, lalu izinkan Perangkat di sekitar dan Lokasi.' },
  { title: 'Perangkat tidak bisa ditulisi', description: 'Yang dipilih kemungkinan bukan printer. Pilih nama perangkat lain.' },
  { title: 'Kertas keluar tapi kosong', description: 'Kertas thermal hanya bisa dicetak di satu sisi. Balik gulungannya.' },
  { title: 'Terhubung tapi tidak mencetak', description: 'Matikan lalu nyalakan printer, cari lagi, dan hubungkan ulang.' },
];

function List({ items, numbered }: { items: Item[]; numbered?: boolean }) {
  return items.map((item, i) => (
    <View key={item.title} style={[{ flexDirection: 'row', gap: 12 }, i > 0 && common.divided]}>
      {numbered && (
        <View style={common.stepNumber}>
          <Text style={common.avatarText}>{i + 1}</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={common.productName}>{item.title}</Text>
        <Text style={common.muted}>{item.description}</Text>
      </View>
    </View>
  ));
}

export function PrinterGuide() {
  return (
    <>
      <Text accessibilityRole="header" style={common.bold}>Cara menghubungkan</Text>
      <Card>
        <List items={STEPS} numbered />
      </Card>
      <Text accessibilityRole="header" style={common.bold}>Yang dibutuhkan</Text>
      <Card>
        <List items={REQUIREMENTS} />
      </Card>
      <Text accessibilityRole="header" style={common.bold}>Kalau ada masalah</Text>
      <Card>
        <List items={PROBLEMS} />
      </Card>
      <AlertInfo severity="info" icon="info" description="Sambungan printer terputus saat aplikasi ditutup. Hubungkan lagi sebelum mulai berjualan." />
    </>
  );
}
