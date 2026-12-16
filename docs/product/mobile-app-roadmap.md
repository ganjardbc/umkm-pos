# Aplikasi Mobile Kasir: Fitur Lanjutan

**Status:** fase 1, 3, 4, dan 5 sudah ditulis, belum diuji di perangkat dengan API berjalan.

Lanjutan dari [rencana v1](mobile-app-plan.md). "Fase" di sini terpisah dari "tahap" di rencana v1.

## Tujuan

Kasir bisa menjalankan outlet dari ponsel tanpa harus membuka web untuk kejadian harian, mulai dari pesanan self-order yang masuk.

## Fase

| Fase | Fitur | Masalah yang diselesaikan | Butuh | Selesai kalau |
|---|---|---|---|---|
| 1 | Notifikasi pesanan self-order | Kasir tidak tahu ada pesanan masuk tanpa membuka Transaksi | API yang sudah ada | Pesanan dari katalog muncul sebagai badge dalam 30 detik dan bisa dibuka |
| 2 | Push notification | Pesanan terlewat saat aplikasi di latar belakang | Token perangkat di API, `expo-notifications`, build native | Notifikasi masuk saat aplikasi tertutup |
| 3 | Ganti dan hapus logo merchant, foto profil | Masih harus lewat web | Image picker, build native | Gambar berubah di mobile dan web |
| 4 | Cek dan ubah stok cepat | Barang habis di jam ramai | Layar stok, endpoint yang sudah ada | Stok bisa disesuaikan dari ponsel |
| 5 | Pelanggan: daftar, tambah, riwayat | Data pelanggan hanya bisa dikelola di web | Layar pelanggan | Kasir menambah dan melihat pelanggan |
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

## Fase 3: Logo merchant dan foto profil

### Cakupan

- Ganti atau hapus logo di layar Merchant, foto profil di Lainnya.
- Dari galeri, dipotong persegi, JPG/PNG/WebP, maksimal 5 MB.
- Butuh development build baru (`expo-image-picker`).

### Permission

| Aksi | Permission |
|---|---|
| Logo merchant | `merchants.update` dan `upload.create` |
| Foto profil | `user.update` dan `upload.create` |

Kasir tidak punya `user.update`, jadi tidak bisa mengganti fotonya sendiri. Perlu endpoint API khusus kalau itu diinginkan.

### API (sudah ada)

- `POST /api/v1/uploads` (multipart, field `file`).
- `PATCH` dan `DELETE /api/v1/merchants/:id/image`.
- `PATCH` dan `DELETE /api/v1/users/:id/avatar`.

## Fase 4: Stok cepat

Dikerjakan sebelum fase 2 dan 3 karena tidak butuh perubahan API atau build native baru.

### Cakupan

- Layar Stok (Lainnya): cari produk, stok outlet aktif, tanda Habis dan Stok Menipis, 20 per halaman.
- Tekan produk: tambah atau kurangi stok, dengan alasan dan catatan, lalu konfirmasi.
- Alasan dan batasnya sama dengan web. Stok tidak bisa di bawah 0.
- `POST /stock/adjust` tidak punya idempotency. Kalau jawaban server tidak diterima, aplikasi membaca ulang stok produk dan tidak mengirim ulang sendiri.

### Permission

| Aksi | Permission |
|---|---|
| Layar Stok | `stock.read` dan `product.read` |
| Sesuaikan stok | `stock.adjust` |

### API (sudah ada)

- `GET /api/v1/products?outlet_id&search&page&limit` mengembalikan `stock_qty` dan `min_stock` per outlet.
- `GET /api/v1/products/:id?outlet_id` untuk membaca ulang.
- `POST /api/v1/stock/adjust`.

### Tidak termasuk

Filter stok menipis, riwayat pergerakan stok, stock opname.

## Fase 5: Pelanggan

### Cakupan

- Layar Pelanggan (Lainnya): daftar, cari nama atau nomor, 20 per halaman.
- Tambah pelanggan: nama, nomor, catatan. Nomor unik per merchant.
- Detail: jumlah transaksi, total belanja, kunjungan terakhir, dan 10 transaksi terakhir dari semua outlet.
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

Ubah dan hapus pelanggan (tetap di web), membuka detail transaksi dari riwayat.

## Tetap di web

Laporan lengkap, export, kelola produk, user dan role, stock opname.
