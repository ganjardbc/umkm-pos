# Rencana Aplikasi Mobile Kasir

**Status:** disetujui, tahap 0 berjalan.

## Keputusan

- Teknologi: React Native (Expo), TypeScript.
- Perangkat: iOS dan Android, fokus ponsel dulu.
- Printer: BLE (Bluetooth Low Energy) dulu. Bluetooth Classic belum didukung.
- Koneksi: v1 hanya online. Offline menyusul.
- Fokus: aplikasi kasir per outlet. Admin, self-order pelanggan, dan laporan tetap di web.

## Layar v1

| Layar | Isi | Permission |
|---|---|---|
| Login | Login, token disimpan aman | - |
| Pilih outlet | Outlet sesuai role user | - |
| Buka kasir | Kas awal, terisi dari kas akhir terakhir | `shift.create` |
| Jualan | Produk, kategori, pencarian, dialog opsi, batas stok | `product.read` |
| Keranjang dan bayar | Meja, pelanggan, diskon, tunai dan kembalian, non-tunai | `transaction.create`, `transaction.discount` |
| Pesanan | Buat pesanan, tambah item, bayar nanti, ubah status | `transaction.create`, `transaction.update_status` |
| Riwayat dan detail | Daftar, cetak ulang, batal dengan alasan | `transaction.read`, `transaction.cancel` |
| Struk dan printer | Pasang printer, tes cetak, cetak, bagikan teks | - |
| Shift | Catat kas, peserta, serah terima, tutup kasir dan ringkasan | `shift.read`, `shift.update` |

## Perubahan API

1. Idempotency di `POST /api/v1/transactions`: kolom referensi dari aplikasi, unik per merchant. Perlu migrasi.
2. Cek versi minimum aplikasi.
3. Sesi: JWT tetap 7 hari. Saat 401, login ulang tanpa menghilangkan keranjang. Refresh token menyusul.

## Susunan `apps/mobile`

- Development build (BLE tidak jalan di Expo Go). Expo Router dipasang mulai tahap 2; tahap 0 cukup satu layar.
- `expo-secure-store` sebagai pengganti localStorage.
- Modul printer: `react-native-ble-manager` (bukan `react-native-ble-plx`, yang punya laporan crash iOS release di New Architecture: issue #1278 masih terbuka) dan encoder dari `apps/merchant/src/modules/transaction/utils/bluetoothPrinter.ts`.
- Aturan keranjang meniru `apps/merchant/src/modules/cashier/stores/actions.ts`.
- Tipe transaksi dan shift ditulis di aplikasi; `@umkm-pos/shared-types` belum punya.
- Kirim `is_offline: false`; jangan meniru default web (`true`).
- Tes untuk hitungan keranjang, diskon, dan encoder struk.

## Tahapan

| Tahap | Isi | Selesai kalau |
|---|---|---|
| 0 | Scaffold dan uji printer | Struk tercetak di Android dan iPhone, build web tetap lolos |
| 1 | Perubahan API | Tes API lolos |
| 2 | Login, outlet, permission | Kasir masuk ke outletnya |
| 3 | Buka kasir, jualan, bayar, struk | Satu transaksi penuh |
| 4 | Pesanan, riwayat, batal, shift, tutup | Satu hari kerja terlewati |
| 5 | TestFlight dan Play internal testing | Dipakai satu outlet percobaan |

## Tidak masuk v1

Offline, push notification, laporan, kelola produk dan stok, admin, layout tablet.

## Risiko dan yang belum diverifikasi

- `apps/mobile` otomatis masuk workspace pnpm (`apps/*`). Kalau Expo butuh ubah mode instalasi pnpm, semua aplikasi ikut terdampak.
- Menambah dependency mengubah `pnpm-lock.yaml`, sehingga semua pipeline CI jalan. Cek pemicu deploy sebelum merge ke `main`.
- Alur persetujuan pembatalan belum dipelajari.
- Tahap 0: kode, typecheck, dan bundle Android/iOS sudah lolos. Build native dan cetak di perangkat asli belum diuji.
- Bundle ID `id.insell.kasir` masih usulan; pastikan sebelum mendaftar di store.

## Menjalankan tahap 0

Dari `apps/mobile`, dengan akun Expo (build di cloud, tanpa Xcode atau Android Studio):

```bash
npx eas-cli@latest login
npx eas-cli@latest device:create   # daftarkan iPhone, lalu aktifkan Developer Mode di iPhone
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios   # perlu akun Apple Developer
pnpm start
```

Build pertama akan menulis `owner` dan `extra.eas.projectId` ke `app.json`; itu wajar. EAS memasang seluruh workspace pnpm (termasuk Prisma dan `bcrypt` milik API), jadi build cloud pertama bisa gagal di bagian itu, bukan di kode mobile.

## Yang perlu disiapkan

Printer BLE, ponsel Android, iPhone, akun Expo, akun Apple Developer.
