# Aplikasi Mobile Merchant: Paritas dengan Web

**Status per 29 Desember 2026:** kode fase 0–6 selesai dan tampilan sudah dirombak. Yang belum: uji perangkat (gerbang fase 0), perbaikan celah RBAC (lihat "Risiko"), dan merge ke `main`.

**Uji:** fase 1–3 pernah diuji di simulator iOS, sebelum perombakan tampilan, jadi perlu diulang. Fase 4–6 belum diuji di perangkat atau simulator (fase 6 butuh development build baru karena menambah `expo-sharing`, `expo-document-picker`, `react-native-svg`). Ganti email: API mengirim kode lewat SMTP; variabel SMTP harus diisi di server dan belum dicoba dengan server email asli. Perangkat fisik dan Android belum. Dengan role bawaan seed, PIN persetujuan tidak pernah diminta (kasir tidak boleh membatalkan; owner dan manager langsung menyetujui).

**Branch:** `feat/mobile-merchant` (sudah memuat `feat/mobile-kasir`).

## Tujuan

Semua fitur `apps/merchant` bisa dipakai dari `apps/mobile`. Ini membalik bagian "Tetap di web" di [roadmap mobile](mobile-app-roadmap.md).

## Keputusan cakupan

| Hal | Asumsi | Alasan |
|---|---|---|
| Katalog pelanggan (self-order QR) | Tetap di web. Mobile hanya menampilkan dan membagikan QR outlet | Dipakai pelanggan lewat browser tanpa login |
| Daftar akun (register) | Masuk, fase 5 | Ada di web. Toko aplikasi punya aturan hapus akun untuk app yang bisa daftar; nonaktifkan akun belum tentu cukup, cek sebelum rilis |
| Pengaturan situs | Tidak dibuat | API `settings/site` hanya stub: nilai tidak disimpan. Web hanya menyimpannya di store lokal |
| Kelola role dan permission | Tidak dibuat, hanya tetapkan role seperti web | Web merchant juga hanya itu; ADR-005 masih usulan |
| Modal (harga pokok) | Tampil lagi di form dan detail produk untuk `product.update` | Perlu untuk kelola produk. API mengirimnya ke siapa pun dengan `product.read` |
| Audit log shift | Tidak dibuat | Tidak ditampilkan di halaman web |

## Navigasi sekarang

Lima tab: **Home**, **Kasir**, **Transaksi** (`transaction.read`), **Shift** (`shift.read`), **Akun**.

| Tempat | Isi |
|---|---|
| Home | Penjualan hari ini dan stok menipis (`dashboard.read`, membuka Dashboard), banner Kas Laci, aksi cepat, Langkah Awal |
| Home: Katalog | Produk, Kategori, Stok, Impor |
| Home: Kelola Usaha | Merchant, Outlet, Pengguna |
| Home: Operasional | Pelanggan, Printer, QR Outlet |
| Home: Laporan | Penjualan, Outlet, Shift Harian, Export |
| Kasir | Kalau shift diwajibkan dan belum dibuka, tombol Buka Kasir tampil di sini |
| Shift | Shift yang berjalan, kasir bertugas, tutup kasir. Kas Laci dan Riwayat punya layar sendiri |
| Akun | Profil, foto, kata sandi, PIN, email, nonaktifkan akun, keluar |

## Matriks paritas

| Fitur web | Di mobile sekarang | Permission | Fase |
|---|---|---|---|
| Kasir, buat transaksi | Ada | `transaction.create` | - |
| Transaksi | Daftar (filter status ganda, pembayaran, sumber, meja, tanggal), detail, bayar, ubah status, batal (PIN), tag Offline | `transaction.*` | 0 |
| Shift | Buka, tutup, kas laci, peserta, serah terima, riwayat, metrik per kasir | `shift.*` | 4 |
| Notifikasi | Ada | `notification.*` | - |
| Printer struk | Ada (khusus mobile) | - | - |
| Pelanggan | Daftar, tambah, detail, ubah, hapus, total belanja, riwayat terakhir | `customer.*` | 1 |
| Kategori | Daftar, tambah, ubah, hapus | `category.*` | 1 |
| Produk | Daftar, detail, tambah, ubah, hapus, gambar, opsi, modal | `product.*`, `upload.create` | 1 |
| Stok | Inventori, riwayat, sesuaikan, opname | `stock.read`, `stock.adjust` | 1 |
| Outlet | Pilih, daftar, detail, tambah, ubah, hapus, gambar | `outlet.*` | 2 |
| Meja dan QR outlet | CRUD meja, tampilkan dan bagikan QR | `outlet.read`, `outlet.update` | 2, 6 |
| Profil merchant | Lihat, ubah, logo | `merchants.read`, `merchants.update` | 2 |
| User dan role | CRUD, foto, role per outlet | `user.*`, `role.assign` | 2 |
| Dashboard | Ringkasan, tren, produk terlaris, perbandingan outlet | `dashboard.read` | 4 |
| Laporan | Penjualan, outlet, shift harian | `report.read`, `shift.read` | 4 |
| Export XLSX dan CSV | Ada | `report.export` | 6 |
| Import produk CSV/Excel | Ada | `product.create` | 6 |
| Pengaturan akun | Edit profil, foto, kata sandi, PIN, email, nonaktifkan akun | `settings.*` | 3 |
| Register | Ada | publik | 5 |
| Beranda | Langkah Awal di Home | per langkah | 5 |

Batas yang diketahui: filter periode dan selisih di riwayat shift hanya memeriksa 100 shift terakhir, karena endpoint daftar tidak punya filter itu.

## Aturan kerja

- Struktur modul mengikuti `apps/mobile/AGENTS.md`: route satu baris di `src/app/`, isi di `src/modules/<fitur>/`.
- Kode permission dari `services/rbac.ts` tiap modul. Menu dan tombol disembunyikan tanpa izin.
- Navigasi mengikuti "Navigasi sekarang": fitur baru masuk kelompok menu di Home, pengaturan akun di tab Akun.
- Aturan validasi disamakan dengan web. Logika non-trivial punya `*.check.ts` dan masuk `pnpm check`.
- Tulis tanpa idempotency (stok, dan sejenisnya): kalau jawaban server hilang, baca ulang, jangan kirim ulang (pola `lostAnswer`).
- Sebelum menulis kode Expo atau React Native, baca dokumentasi SDK 58.

## Fase

Ukuran: S kecil, M sedang, L besar. Tiap fase bisa dirilis sendiri, satu PR per modul.

### Fase 0: Fondasi (S)

- Uji fitur `feat/mobile-kasir` di Android dan iPhone dengan API berjalan. **Gerbang** sebelum fase 1.
- Menu dikelompokkan (sekarang di Home).
- Penyegaran sesi setelah outlet atau role berubah. `/auth/profile` tidak mengembalikan outlet dan permission; `GET /rbac/users/:userId/roles` mengembalikan keduanya, jadi tidak perlu endpoint baru. Endpoint itu harus diperbaiki dulu (lihat "Risiko").
- Workflow CI terpisah untuk mobile (`.github/workflows/mobile.yml`: `typecheck`, `check`), trigger `pull_request` dengan filter path `apps/mobile/**`. Perubahan di `.github/workflows/**` dianggap global oleh `ci.yml`, jadi merge ke `main` menjalankan semua deploy.
- Perbarui roadmap.

**Selesai kalau:** uji perangkat lolos, workflow mobile hijau di PR.

**Status:** menu, penyegaran sesi, `mobile.yml`, dan roadmap selesai. Uji perangkat dan perbaikan endpoint RBAC belum.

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
| Fitur dan tampilan baru belum diuji di perangkat | Gerbang di fase 0 |
| Branch belum digabung ke `main` dan sudah lebih dari 100 commit di depan | Uji, lalu gabung. Merge ke `main` memicu deploy dan migrasi |
| `GET /rbac/users/:userId/roles` **masih** tanpa cek permission dan tanpa filter `merchant_id`: user login mana pun bisa membaca nama, email, dan role user merchant lain bila tahu ID-nya. Kode yang sama ada di `main` | Perbaiki di API, terpisah dari branch ini. Membaca role sendiri harus tetap boleh (dipakai penyegaran sesi mobile) |
| Daftar user peserta shift dibatasi 100 | Daftar baru pakai `usePaginatedList` |
| Aplikasi makin berat untuk kasir | Fitur lain di balik permission |

## Di luar rencana ini

Push notification, offline, rilis store. Tetap di roadmap mobile.
