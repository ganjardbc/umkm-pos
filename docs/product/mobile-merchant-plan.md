# Aplikasi Mobile Merchant: Paritas dengan Web

**Status:** kode fase 0–6 selesai; fase 1, 2, dan 3 diuji di simulator iOS, fase 4–6 belum diuji di perangkat/simulator (fase 6 butuh development build baru karena menambah `expo-sharing`, `expo-document-picker`, `react-native-svg`). Ganti email: API mengirim kode lewat SMTP; variabel SMTP harus diisi di server dan belum dicoba dengan server email asli. Perangkat fisik dan Android belum. Dengan role bawaan seed, PIN persetujuan tidak pernah diminta (kasir tidak boleh membatalkan; owner dan manager langsung menyetujui).
**Branch:** `feat/mobile-merchant` (dari `feat/mobile-kasir`).

## Tujuan

Semua fitur `apps/merchant` bisa dipakai dari `apps/mobile`. Ini membalik bagian "Tetap di web" (termasuk barisnya di tabel "Belum dikerjakan") di [roadmap mobile](mobile-app-roadmap.md); roadmap diperbarui di fase 0.

## Keputusan cakupan

| Hal | Asumsi | Alasan |
|---|---|---|
| Katalog pelanggan (self-order QR) | Tetap di web. Mobile hanya menampilkan dan membagikan QR outlet | Dipakai pelanggan lewat browser tanpa login |
| Daftar akun (register) | Masuk, fase 5 | Ada di web. Toko aplikasi punya aturan hapus akun untuk app yang bisa daftar; nonaktifkan akun belum tentu cukup, cek sebelum rilis |
| Pengaturan situs | Tidak dibuat | API `settings/site` hanya stub: nilai tidak disimpan. Web hanya menyimpannya di store lokal |
| Kelola role dan permission | Tidak dibuat, hanya tetapkan role seperti web | Web merchant juga hanya itu; ADR-005 masih usulan |
| Modal (harga pokok) | Tampil lagi di form dan detail produk untuk `product.update` | Perlu untuk kelola produk. API mengirimnya ke siapa pun dengan `product.read` |
| Audit log shift | Tidak dibuat | Tidak ditampilkan di halaman web |

## Matriks paritas

| Fitur web | Mobile sekarang | Kurang | Permission | Fase |
|---|---|---|---|---|
| Kasir, buat transaksi | Ada | - | `transaction.create` | - |
| Transaksi: daftar, detail, bayar, status, batal (PIN) | Ada (cari dan filter status setara) | Penanda Online/Offline di kartu | `transaction.*` | 0 |
| Shift: buka, tutup, kas, peserta, serah terima, riwayat | Ada | Metrik per kasir, filter riwayat | `shift.*` | 4 |
| Notifikasi | Ada | - | `notification.*` | - |
| Printer struk | Ada (khusus mobile) | - | - | - |
| Pelanggan | Daftar, tambah, detail | Ubah, hapus, total belanja, riwayat transaksi terakhir | `customer.update`, `customer.delete` | 1 |
| Kategori produk | Hanya filter | Daftar, tambah, ubah, hapus | `category.*` | 1 |
| Produk | Daftar, detail | Tambah, ubah, hapus, gambar, opsi, modal | `product.*`, `upload.create` | 1 |
| Stok | Sesuaikan, peringatan menipis | Daftar inventori, riwayat, opname | `stock.read`, `stock.adjust` | 1 |
| Outlet | Pilih outlet | Daftar, detail, tambah, ubah, hapus, gambar | `outlet.*` | 2 |
| Meja dan QR outlet | Pilih meja di kasir | CRUD meja, QR | `outlet.read`, `outlet.update` | 2 |
| Profil merchant | Tidak ada | Lihat, ubah, logo | `merchants.read`, `merchants.update` | 2 |
| User dan penetapan role | Tidak ada | CRUD, foto, role per outlet | `user.*`, `role.assign` | 2 |
| Dashboard | Ringkasan hari ini | Grafik penjualan, produk terlaris, perbandingan outlet, overview | `dashboard.read` | 4 |
| Laporan penjualan, outlet, shift harian | Tidak ada | Semua | `report.read`, `shift.read` | 4 |
| Export XLSX dan CSV | Tidak ada | Semua | `report.export` | 6 |
| Import produk CSV/Excel | Tidak ada | Semua | `product.create` | 6 |
| Pengaturan akun | Edit profil, foto | Ganti password, PIN, email, nonaktifkan akun | `settings.*` | 3 |
| Register | Tidak ada | Semua | publik | 5 |
| Beranda (langkah awal merchant baru) | Tidak ada | Tiga langkah: produk, user, transaksi | per langkah | 5 |

Endpoint untuk semua baris di atas sudah ada di `apps/api`. Tidak ada migrasi database. Kemungkinan perubahan API: lihat "Risiko".

## Aturan kerja

- Struktur modul mengikuti `apps/mobile/AGENTS.md`: route satu baris di `src/app/`, isi di `src/modules/<fitur>/`.
- Kode permission dari `services/rbac.ts` tiap modul. Menu dan tombol disembunyikan tanpa izin.
- Navigasi utama 5 tab (Dashboard untuk izin `dashboard.read`, Kasir, Transaksi, Shift, Lainnya). Fitur lain masuk tab **Lainnya**, dikelompokkan: Katalog, Operasional, Laporan, Pengaturan, Akun.
- Aturan validasi disamakan dengan web. Logika non-trivial punya `*.check.ts` dan masuk `pnpm check`.
- Tulis tanpa idempotency (stok, dan sejenisnya): kalau jawaban server hilang, baca ulang, jangan kirim ulang (pola `lostAnswer`).
- Sebelum menulis kode Expo atau React Native, baca dokumentasi SDK 58.

## Pulihkan dari git, jangan tulis ulang

Commit `9e3a7c1` lalu `5df712a` menghapus layar dan detail yang sekarang dibutuhkan lagi. Ambil dari commit sebelum penghapusan, lalu sesuaikan dengan komponen sekarang.

| File | Ambil dari | Fase |
|---|---|---|
| `modules/stock/pages/Stock.tsx` | `5df712a^` | 1 |
| Total belanja dan riwayat di `CustomerDetail.tsx` | `5df712a^` | 1 |
| Modal dan jumlah grup opsi di `Products.tsx` | `5df712a^` | 1 |
| Penanda Online/Offline di `TransactionCard.tsx` | `5df712a^` | 1 |
| Harga pokok dan detail lain di `ProductDetail.tsx` | `5df712a^` | 1 |
| `modules/merchants/` (`Merchant.tsx`, `EditMerchant.tsx`, `services/`), route `app/merchant/` | `9e3a7c1^` | 2 |
| `renameMerchant` di `helpers/auth.tsx`, `Stack.Screen merchant/edit` di `RootLayout.tsx`, teks izin galeri (logo) di `app.json` | `9e3a7c1^` | 2 |
| `modules/dashboard/pages/Dashboard.tsx`, `components/Bar.tsx`, `Stat.tsx` | `5df712a^` | 4 |
| `components/DateRangeField.tsx`, `helpers/calendar.ts` | `5df712a^` | 4 |
| Metrik per kasir di `ShiftDetail.tsx`, filter di `ShiftHistory.tsx` | `5df712a^` | 4 |
| `modules/landing/pages/Landing.tsx` | `5df712a^` | 5 |

```bash
git show 5df712a^:apps/mobile/src/modules/stock/pages/Stock.tsx
```

## Fase

Ukuran: S kecil, M sedang, L besar. Tiap fase bisa dirilis sendiri, satu PR per modul.

### Fase 0: Fondasi (S)

- Uji fitur `feat/mobile-kasir` di Android dan iPhone dengan API berjalan. **Gerbang** sebelum fase 1.
- Menu Lainnya dikelompokkan.
- Penyegaran sesi setelah outlet atau role berubah. `/auth/profile` tidak mengembalikan outlet dan permission; `GET /rbac/users/:userId/roles` mengembalikan keduanya, jadi tidak perlu endpoint baru. Endpoint itu harus diperbaiki dulu (lihat "Risiko").
- Workflow CI terpisah untuk mobile (`.github/workflows/mobile.yml`: `typecheck`, `check`), trigger `pull_request` dengan filter path `apps/mobile/**`. Perubahan di `.github/workflows/**` dianggap global oleh `ci.yml`, jadi merge ke `main` menjalankan semua deploy.
- Perbarui roadmap.

**Selesai kalau:** uji perangkat lolos, workflow mobile hijau di PR.

### Fase 1: Katalog dan stok (L)

Tanpa library native baru. Komponen form yang dipakai berulang (konfirmasi hapus, pilihan ganda, toggle) dibuat saat pertama dibutuhkan.

1. Pelanggan: ubah dan hapus (S).
2. Kategori: CRUD (S).
3. Produk: tambah, ubah, hapus, gambar (pakai `useImageEditor`), editor opsi (L).
4. Stok: daftar inventori, riwayat, opname (M).

**Selesai kalau:** produk baru dibuat dari ponsel, langsung bisa dijual di Kasir, dan stok opname tercatat di riwayat web.

### Fase 2: Outlet, merchant, user (L)

1. Profil merchant dan logo (S).
2. Outlet: CRUD dan gambar (M).
3. Meja: CRUD (S). Tampilkan QR di fase 6.
4. User: CRUD, foto, penetapan role per outlet (M).

**Selesai kalau:** owner membuat outlet, membuat kasir, memberi role, dan kasir itu bisa login di outlet tersebut.

### Fase 3: Pengaturan akun (S)

Ganti password, set PIN, ganti email (verifikasi lalu simpan), nonaktifkan akun. Ganti password dan nonaktifkan mencabut semua sesi: mobile langsung keluar dengan pesan jelas.

**Selesai kalau:** PIN yang dibuat di ponsel diterima saat batal transaksi, dan ganti password memaksa login ulang.

### Fase 4: Dashboard dan laporan (M)

- Dashboard: ringkasan, tren penjualan, produk terlaris, perbandingan outlet. Grafik batang dari `View`, tanpa library chart.
- Laporan: penjualan, outlet, shift harian, dengan rentang tanggal.
- Metrik per kasir dan filter riwayat shift.

**Selesai kalau:** angka di ponsel sama dengan web untuk outlet dan rentang tanggal yang sama.

### Fase 5: Onboarding (S)

Register dan beranda langkah awal.

**Selesai kalau:** merchant baru bisa daftar dan menyelesaikan transaksi pertama hanya dari ponsel.

### Fase 6: File dan QR (M)

Semua butuh library baru, jadi digabung ke **satu** development build. Nama di bawah kandidat; pastikan cocok dengan SDK 58 dan pasang lewat `npx expo install`.

| Fitur | Kandidat |
|---|---|
| Export XLSX dan CSV, lalu bagikan | `expo-file-system` (sudah ada), `expo-sharing` |
| Import produk | `expo-document-picker`, `xlsx` |
| QR outlet | `react-native-qrcode-svg`, `react-native-svg` |

QR membuka katalog di web: `<origin web merchant>/menu/<outletId>`. Web memakai origin browser, jadi mobile perlu env baru, mis. `EXPO_PUBLIC_WEB_URL`.

Export tidak bisa lewat `services/api.ts`: client itu selalu parse JSON dan timeout 15 detik. Perlu jalur unduh biner yang tetap membawa token dan `X-Outlet-Id`, dan mengulang sekali setelah refresh saat 401.

**Selesai kalau:** file export terbuka di aplikasi spreadsheet, import 100 baris berhasil, QR bisa dipindai dan membuka katalog.

## Urutan

```
0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6
```

Fase 3 dan 4 tidak bergantung pada 1 dan 2, jadi bisa dimajukan. Kalau laporan lebih penting daripada kelola data, kerjakan 4 setelah 0.

## Risiko

| Risiko | Penanganan |
|---|---|
| Dibangun di atas fitur yang belum diuji di perangkat | Gerbang di fase 0 |
| `feat/mobile-kasir` belum digabung ke `main`, branch makin jauh | Gabung `mobile-kasir` setelah uji, lalu rebase. Merge ke `main` memicu deploy dan migrasi |
| Daftar user peserta shift dibatasi 100; layar baru bisa mengulang batas itu | Semua daftar baru pakai `usePaginatedList` |
| Form panjang (produk, opsi) di layar kecil | Halaman penuh, bukan sheet |
| Aplikasi makin berat untuk kasir | Kasir tetap layar pertama; fitur lain di balik permission |
| `GET /rbac/users/:userId/roles` tanpa cek permission dan tanpa filter `merchant_id`: user login mana pun bisa membaca nama, email, dan role user merchant lain bila tahu ID-nya | Perbaiki di API sebelum fase 0, terpisah dari branch ini |
| Perubahan API yang mungkin | Endpoint foto sendiri untuk kasir (tidak wajib) |

## Di luar rencana ini

Push notification, offline, rilis store. Tetap di roadmap mobile.
