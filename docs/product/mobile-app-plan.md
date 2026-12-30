# Rencana Aplikasi Mobile Kasir

**Status:** tahap 0–4 sudah ditulis; tahap 5 (rilis) tertunda. Ringkasan terkini ada di [roadmap](mobile-app-roadmap.md#status-per-29-desember-2026).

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

1. Idempotency di `POST /api/v1/transactions`: aplikasi mengirim `client_ref` (UUID, satu per checkout). Unik per outlet. Kirim ulang mengembalikan transaksi yang sama. Migrasi `20261216000000_add_client_ref_to_transactions`.
2. Cek versi minimum aplikasi: `GET /api/v1/app/mobile-config` mengembalikan `min_version`, diatur lewat env `MOBILE_MIN_VERSION` (default `1.0.0`).
3. `PATCH /:id/pay` dan `POST /:id/cancel` belum aman diulang: kirim ulang setelah berhasil mendapat error (400 atau 409). Di tahap 4, saat error itu muncul, aplikasi membaca ulang `GET /api/v1/transactions/:id` dan memakai statusnya. Bayar ganda yang bersamaan kini dijawab 409, tidak lagi memotong stok dua kali.
4. Sesi: access token 15 menit, diperpanjang dengan refresh token (lihat [roadmap fase 6](mobile-app-roadmap.md)). Kalau sesi benar-benar habis, login ulang tanpa menghilangkan keranjang.

## Susunan `apps/mobile`

- Modul per fitur di `src/modules/`, seperti `apps/merchant`; `src/app/` hanya berisi route. Detail di `apps/mobile/AGENTS.md`.
- Development build (BLE tidak jalan di Expo Go). Expo Router dipasang mulai tahap 2; tahap 0 cukup satu layar.
- `expo-secure-store` sebagai pengganti localStorage.
- Modul printer: `react-native-ble-manager` (bukan `react-native-ble-plx`, yang punya laporan crash iOS release di New Architecture: issue #1278 masih terbuka) dan encoder dari `apps/merchant/src/modules/transaction/utils/bluetoothPrinter.ts`.
- Aturan keranjang (`src/modules/cashier/helpers/cart.ts`) meniru `apps/merchant/src/modules/cashier/stores/actions.ts`.
- Tipe transaksi dan shift ditulis di aplikasi; `@umkm-pos/shared-types` belum punya.
- "Pesanan Offline?" mengikuti web (bawaan `true`). Saat melunasi pesanan, toggle mulai dari nilai pesanan itu.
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

Sejak itu dashboard ringkas, lihat produk, dan penyesuaian stok sudah masuk. Lihat [roadmap](mobile-app-roadmap.md).

## Risiko dan yang belum diverifikasi

- `apps/mobile` otomatis masuk workspace pnpm (`apps/*`). Kalau Expo butuh ubah mode instalasi pnpm, semua aplikasi ikut terdampak.
- Menambah dependency mengubah `pnpm-lock.yaml`, sehingga semua pipeline CI jalan. Cek pemicu deploy sebelum merge ke `main`.
- Alur persetujuan pembatalan belum dipelajari.
- Tahap 0: kode, typecheck, dan bundle Android/iOS sudah lolos. Build native dan cetak di perangkat asli belum diuji.
- Bundle ID `id.insell.kasir` masih usulan; pastikan sebelum mendaftar di store.

## Status tahap 2

Login, pilih outlet, permission per outlet, header `X-Outlet-Id`, sesi habis, dan cek versi minimum sudah ditulis. Lolos typecheck, tes aturan sesi, dan bundle Android/iOS; belum dicoba di perangkat.

Alamat API diambil dari `EXPO_PUBLIC_API_URL`. Ponsel tidak bisa memakai `localhost`, jadi pakai IP komputer di jaringan yang sama:

```bash
EXPO_PUBLIC_API_URL=http://<ip-komputer>:3000 pnpm start
```

Build rilis (tahap 5) perlu URL API production di `eas.json`.

Syarat tahap 3: isi keranjang disimpan di atas navigator yang dijaga (context di `_layout` atau disimpan ke penyimpanan), supaya tidak hilang saat sesi habis dan kasir login ulang.

## Status tahap 3

Buka kasir, daftar produk (cari, kategori, opsi, batas stok), keranjang, diskon, bayar (tunai, debit, e-wallet, QRIS), dan struk (cetak BLE, bagikan teks) sudah ditulis.

Ditunda ke tahap 4: meja, pelanggan, "Buat Pesanan", bergabung ke shift milik kasir lain, catat kas.

Kalau jawaban server tidak diterima saat membayar, keranjang dikunci dan "Coba lagi" mengirim ulang isi yang sama dengan `client_ref` yang sama.

Perlu migrasi `20261216000000_add_client_ref_to_transactions` di database.

## Status tahap 4

Riwayat (bertahap per 20), detail, cetak ulang, batal dengan alasan (PIN manajer bila tanpa `transaction.cancel_approve`), bayar nanti, ubah status, tambah item, "Buat Pesanan", meja, pelanggan, layar Shift (Lainnya): catat kas, peserta, serah terima, tutup kasir dan ringkasan, sudah ditulis. Lolos `check`, typecheck, dan bundle Android/iOS; belum dicoba di perangkat atau dengan API yang berjalan.

- Kasir yang belum jadi peserta ditambahkan oleh pemilik shift dari layar Shift (butuh `shift.update` dan `user.read`).
- Tambah item tidak punya idempotency: aplikasi membaca pesanan dulu dan berhenti kalau jumlah barisnya sudah berubah.

## Status tahap 5

**Tertunda.** Uji di perangkat sudah dilakukan dengan hasil cukup (menurut pemilik proyek); akun store dilewati dulu. Yang ada baru konfigurasi: profil `production` dan submit (Play track `internal`) di `eas.json`.

Urutan sebelum rilis:

0. Pastikan `id.insell.kasir`. Setelah unggahan pertama, nama paket Android dan bundle ID iOS tidak bisa diubah.
1. **Jangan bagikan build production sebelum API branch `feat/mobile-kasir` di-deploy dan migrasi `client_ref` dijalankan.** API lama tidak menolak `client_ref`, hanya mengabaikannya, sehingga "Coba lagi" bisa mencatat penjualan dua kali. Cek deploy: `curl https://api.insell.id/api/v1/app/mobile-config` menjawab 200; cek migrasinya terpisah.
2. Uji build development di ponsel dengan printer asli (tahap 0, 3, 4).
3. `npx eas-cli@latest build --profile production --platform android` (dan `ios`).
4. Android: unggahan pertama dilakukan manual di Play Console. Setelahnya `npx eas-cli@latest submit --profile production --platform android`.
5. iOS: `npx eas-cli@latest submit --platform ios`, lalu undang penguji di TestFlight.

## Menjalankan tahap 0

Setelah app terbuka, tekan "Uji printer" di layar masuk; uji cetak tidak perlu login atau API.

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
