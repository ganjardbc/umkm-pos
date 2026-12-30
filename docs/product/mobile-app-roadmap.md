# Aplikasi Mobile Kasir: Fitur Lanjutan

**Status:** fase 1, 3, 4, 5, dan 6 sudah ditulis; uji perangkat belum lengkap. Fase 2 (push) dan 7 (offline) belum dikerjakan.

## Status per 29 Desember 2026

Semua pekerjaan ada di branch `feat/mobile-merchant` (sudah memuat `feat/mobile-kasir`), belum digabung ke `main` dan belum dirilis. Aplikasi tidak lagi khusus kasir: paritas dengan web merchant dikerjakan menurut [rencana paritas](mobile-merchant-plan.md).

### Sudah dikerjakan

| Area | Isi |
|---|---|
| Masuk | Login, registrasi merchant, pilih outlet, permission per outlet, sesi dengan refresh token, cek versi minimum |
| Navigasi | Tab: Home, Kasir, Transaksi, Shift, Akun. Home memuat ringkasan hari ini, Kas Laci, dan semua menu usaha |
| Kasir | Buka kasir, produk (cari, kategori, opsi, batas stok), keranjang, catatan item, diskon, meja, pelanggan, bayar, bayar nanti, tambah item |
| Struk dan printer | Cetak BLE, bagikan teks, panduan dan status printer |
| Transaksi | Daftar dengan filter status, pembayaran, sumber, meja, dan tanggal; detail, bayar, ubah status, batal |
| Shift | Shift berjalan, peserta, serah terima, tutup kasir; Kas Laci dan Riwayat di layar terpisah |
| Kelola usaha | Produk (termasuk impor), kategori, stok dan opname, pelanggan, merchant, outlet, meja, QR, user dan role |
| Laporan | Dashboard, penjualan, outlet, shift harian, export |
| Akun | Profil, foto, kata sandi, PIN, email, nonaktifkan akun |
| Notifikasi | Lonceng, daftar, tandai dibaca, getar saat aplikasi terbuka |
| Kualitas UI | Dialog konfirmasi sendiri, tombol utama menempel di bawah, input rupiah berpemisah, indikator muat, satu gaya tampilan kosong |

`typecheck` dan `pnpm check` lolos (29 Desember). CI mobile ada di `.github/workflows/mobile.yml`. Aplikasi mobile belum punya lint.

### Belum dikerjakan

| Hal | Keterangan |
|---|---|
| Uji di perangkat | Lihat status uji di [rencana paritas](mobile-merchant-plan.md). Android, perangkat fisik, dan printer asli termasuk |
| Celah akses RBAC | `GET /rbac/users/:userId/roles` tidak memfilter merchant; rincian di [rencana paritas](mobile-merchant-plan.md#risiko) |
| Merge dan deploy | Belum digabung ke `main` |
| Push notification (fase 2) | Pesanan masuk tidak berbunyi saat aplikasi tertutup |
| Ganti foto sendiri untuk kasir | Butuh endpoint API baru (`user.update` tidak dimiliki kasir) |
| Lebih dari 100 user atau outlet | Daftar peserta shift hanya memuat 100 pertama |

### Ditunda

| Hal | Keterangan |
|---|---|
| Rilis (tahap 5) | Akun store, build production, TestFlight dan Play internal |
| Offline (fase 7) | Perlu rencana sendiri |

### Rencana berikutnya (usulan)

1. **Perbaiki celah RBAC** di API.
2. **Uji di perangkat** (Android dan iPhone, API berjalan): satu hari kerja penuh, cetak struk, popup di atas sheet, export, impor, QR.
3. **Rilis server:** gabungkan ke `main`. CI men-deploy API dan web otomatis, dan `deploy.sh` menjalankan migrasi `client_ref`, `refresh_tokens`, dan `split_report_permissions`. Migrasi jalan setelah container API baru menyala, jadi pilih jam sepi dan cek login setelahnya. Isi variabel SMTP di server.
4. **Push notification.**

API dan migrasi harus sudah live sebelum build production dibagikan. Langkah rinci ada di [rencana v1, status tahap 5](mobile-app-plan.md#status-tahap-5).

Lanjutan dari [rencana v1](mobile-app-plan.md). "Fase" di sini terpisah dari "tahap" di rencana v1.

## Tujuan

Kasir bisa menjalankan outlet dari ponsel tanpa harus membuka web untuk kejadian harian, mulai dari pesanan self-order yang masuk.

## Fase

| Fase | Fitur | Masalah yang diselesaikan | Butuh | Selesai kalau |
|---|---|---|---|---|
| 1 | Notifikasi pesanan self-order | Kasir tidak tahu ada pesanan masuk tanpa membuka Transaksi | API yang sudah ada | Pesanan dari katalog muncul sebagai badge dalam 30 detik dan bisa dibuka |
| 2 | Push notification | Pesanan terlewat saat aplikasi di latar belakang | Token perangkat di API, `expo-notifications`, build native | Notifikasi masuk saat aplikasi tertutup |
| 3 | Ganti dan hapus foto profil | Masih harus lewat web | Image picker, build native | Foto berubah di mobile dan web |
| 4 | Cek dan ubah stok cepat | Barang habis di jam ramai | Layar produk, endpoint yang sudah ada | Stok bisa disesuaikan dari ponsel |
| 5 | Pelanggan: daftar, tambah, ringkasan kunjungan | Data pelanggan hanya bisa dikelola di web | Layar pelanggan | Kasir menambah dan melihat pelanggan |
| 6 | Refresh token | Login ulang tiap 7 hari | Perubahan API | Sesi tetap hidup selama dipakai |
| 7 | Offline | Internet outlet putus | Antrean transaksi, sinkron stok | Perlu rencana sendiri |

Urutan fase 2 ke atas mengikuti masukan dari outlet percobaan.

## Fase 1: Notifikasi pesanan

### Cakupan

- Lonceng di header dengan jumlah belum dibaca (`9+` bila lebih dari 9).
- Layar Notifikasi: Semua dan Belum dibaca, 20 per halaman.
- Tekan notifikasi: ditandai dibaca, lalu membuka detail transaksi.
- "Tandai semua dibaca".
- Cek berkala tiap 30 detik (sama seperti web), hanya saat aplikasi terbuka.
- Ponsel bergetar saat ada pesanan baru, selama aplikasi terbuka.

### Permission

| Aksi | Permission |
|---|---|
| Lonceng dan daftar | `notification.read` |
| Tandai dibaca | `notification.update` |

### API (sudah ada)

- `GET /api/v1/notification?page&limit&unread` mengembalikan `data` dan `meta.unreadCount`.
- `PATCH /api/v1/notification/:id/read` dan `PATCH /api/v1/notification/read-all`.
- Outlet aktif diambil dari header `X-Outlet-Id`.
- Notifikasi dibuat saat pelanggan memesan (`order_created`) atau menambah item (`order_item_added`), hanya untuk user yang punya `transaction.read` di outlet itu.

### Tidak termasuk

Push notification, suara, notifikasi stok dan shift.

## Fase 3: Foto profil

### Cakupan

- Ganti atau hapus foto profil di tab Akun.
- Dari galeri, dipotong persegi, JPG/PNG/WebP, maksimal 5 MB.
- Butuh development build baru (`expo-image-picker`).

### Permission

| Aksi | Permission |
|---|---|
| Foto profil | `user.update` dan `upload.create` |

Kasir tidak punya `user.update`, jadi tidak bisa mengganti fotonya sendiri. Perlu endpoint API khusus kalau itu diinginkan.

### API (sudah ada)

- `POST /api/v1/uploads` (multipart, field `file`).
- `PATCH` dan `DELETE /api/v1/users/:id/avatar`.

## Fase 4: Stok cepat

Dikerjakan sebelum fase 2 dan 3 karena tidak butuh perubahan API atau build native baru.

### Cakupan

- Layar Produk (dari Home): cari produk, stok outlet aktif, tanda Habis dan Stok Menipis, 20 per halaman.
- Tombol "Sesuaikan Stok": tambah atau kurangi stok, dengan alasan dan catatan, lalu konfirmasi.
- Alasan dan batasnya sama dengan web. Stok tidak bisa di bawah 0.
- `POST /stock/adjust` tidak punya idempotency. Kalau jawaban server tidak diterima, aplikasi membaca ulang stok produk dan tidak mengirim ulang sendiri.

### Permission

| Aksi | Permission |
|---|---|
| Layar Produk | `product.read` |
| Sesuaikan stok | `stock.adjust` |

### API (sudah ada)

- `GET /api/v1/products?outlet_id&search&page&limit` mengembalikan `stock_qty` dan `min_stock` per outlet.
- `GET /api/v1/products/:id?outlet_id` untuk membaca ulang.
- `POST /api/v1/stock/adjust`.

### Tidak termasuk

Filter stok menipis. Riwayat pergerakan dan stock opname kemudian masuk lewat rencana paritas.

## Fase 5: Pelanggan

### Cakupan

- Layar Pelanggan (dari Home): daftar, cari nama atau nomor, 20 per halaman.
- Tambah pelanggan: nama, nomor, catatan. Nomor unik per merchant.
- Detail: telepon, catatan, jumlah transaksi, dan kunjungan terakhir.
- Kalau jawaban server tidak diterima saat menambah, aplikasi mencari nama itu dan tidak mengirim ulang sendiri.

### Permission

| Aksi | Permission |
|---|---|
| Daftar dan detail | `customer.read` |
| Tambah | `customer.create` |

### API (sudah ada)

- `GET /api/v1/customers?search&page&limit`
- `GET /api/v1/customers/:id`
- `POST /api/v1/customers`

### Tidak termasuk

Ubah dan hapus pelanggan kemudian masuk lewat rencana paritas.

## Fase 6: Refresh token

Berlaku untuk web merchant, web admin, dan mobile.

### Cara kerja

- Access token (JWT) berlaku 15 menit. Refresh token berlaku 30 hari, dihitung ulang setiap dipakai.
- Refresh token diganti setiap dipakai. Token lama masih diterima 60 detik, supaya jawaban yang hilang di jalan tidak membuat logout.
- Database hanya menyimpan hash SHA-256.
- Saat 401, klien meminta token baru lalu mengulang permintaan sekali. Gangguan jaringan tidak membuat logout.
- Ganti password atau nonaktifkan akun mencabut semua sesi, termasuk yang sedang dipakai (berlaku setelah access token habis, paling lama 15 menit).

### API

- `POST /api/v1/auth/login` dan `/auth/register` kini juga mengembalikan `refresh_token`.
- `POST /api/v1/auth/refresh` `{ refresh_token }`: pasangan token baru, atau 401.
- `POST /api/v1/auth/logout` `{ refresh_token }`: mencabut token.

### Sebelum deploy

1. Jalankan migrasi `20261217000000_add_refresh_tokens`, baru deploy API.
2. Deploy API dan web bersamaan. Web lama akan diminta login ulang tiap 15 menit dengan API baru.
3. Env opsional di API: `JWT_ACCESS_EXPIRES_IN` (default `15m`), `JWT_REFRESH_EXPIRES_DAYS` (default `30`). `JWT_EXPIRES_IN` tidak dipakai.

## Tetap di web

- Katalog pelanggan (self-order lewat QR); mobile hanya menampilkan dan membagikan QR.
- Admin platform (`apps/admin`).

Keputusan cakupan lain ada di [rencana paritas](mobile-merchant-plan.md#keputusan-cakupan).
