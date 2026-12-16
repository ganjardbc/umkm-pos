# Aplikasi Mobile Kasir: Fitur Lanjutan

**Status:** fase 1 sudah ditulis, belum diuji di perangkat dengan API berjalan.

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

## Tetap di web

Laporan lengkap, export, kelola produk, user dan role, stock opname.
