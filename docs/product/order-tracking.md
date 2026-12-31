# Lacak Proses Pesanan per Outlet

Status: API dan web selesai (tugas 1–5); sudah dicek di browser; mobile belum. Tanggal: 2027-01-01.

## 1. Masalah
Setiap transaksi kasir dimulai dari `diterima`, termasuk yang sudah lunas, lalu harus dimajukan satu per satu: Proses → Sampai → Selesai. Alur ini cocok untuk F&B. Di toko retail, barang sudah dibawa pembeli saat dibayar, sehingga langkah-langkah itu hanya menjadi pekerjaan tambahan dan daftar transaksi penuh pesanan yang tampak belum selesai.

## 2. Keputusan
- Setelan per outlet **"Lacak proses pesanan"**: kolom `outlets.order_tracking_enabled`, boolean, bawaan `true`. Outlet yang sudah ada tidak berubah.
- Nilai `order_status` tidak bertambah.
- Aturannya ditentukan server. Web dan mobile hanya menyesuaikan tampilan.
- Pesanan menu QR tetap harus dikonfirmasi kasir, baik setelan aktif maupun mati.

**Ditolak:** jenis usaha F&B/Retail (terlalu lebar, dan kafe tanpa pelacakan tetap butuh saklar) dan status buatan sendiri (mengubah transisi, filter, warna, dan menu QR tanpa kebutuhan nyata).

## 3. Aturan saat setelan mati

| Kejadian | Status |
|---|---|
| Kasir, bayar langsung | Langsung `selesai` |
| Kasir, Bayar Nanti | `diterima` |
| Menu QR, pesanan baru | `menunggu_konfirmasi` |
| Kasir menekan "Terima" | `diterima` |
| Pesanan dibayar, dari status apa pun | `selesai` |

- Setiap perpindahan ke `selesai` mengisi `completed_at` dan menutup sesi pelanggan (`customer_sessions.status = closed`), sama seperti sekarang lewat `PATCH /transactions/:id/status`.
- Membayar pesanan QR yang belum dikonfirmasi dianggap sekaligus mengonfirmasinya.
- `PATCH /transactions/:id/status` hanya menerima:
  - `menunggu_konfirmasi` → `diterima`;
  - `diterima`, `diproses`, atau `sampai` → `selesai`, **hanya bila sudah dibayar**. Ini untuk pesanan yang masih berjalan saat setelan dimatikan.
- Pesanan yang belum dibayar tidak bisa ditutup manual, hanya lewat pembayaran atau pembatalan.
- Tambah item tetap boleh selama belum dibayar, seperti sekarang.
- Mematikan setelan tidak mengubah status pesanan lama. Mengaktifkannya lagi juga tidak.

Saat setelan aktif, semua perilaku sama seperti sekarang.

## 4. Data dan API
- Migrasi: tambah `outlets.order_tracking_enabled BOOLEAN NOT NULL DEFAULT true`.
- `POST /outlets` dan `PATCH /outlets/:id` menerima `order_tracking_enabled`. Izinnya sama dengan setelan outlet lain.
- `GET /transactions` dan `GET /transactions/:id` menyertakan `outlets.order_tracking_enabled` (di objek outlet), supaya kasir tanpa izin `outlet.read` tetap bisa menampilkan layar yang benar.
- `POST /transactions`, pembayaran pesanan, dan `PATCH .../status` mengikuti bagian 3.

## 5. Tampilan saat setelan mati

| Layar | Perubahan |
|---|---|
| Form outlet (web dan mobile) | Saklar "Lacak proses pesanan" dengan penjelasan: matikan untuk toko yang barangnya langsung dibawa pembeli |
| Daftar transaksi | Chip filter status disembunyikan. Tombol Proses dan Sampai tidak ada |
| Detail transaksi | Stepper disembunyikan. Tombol "Terima" atau "Selesai" tetap tampil bila berlaku |
| Halaman pesanan pelanggan (menu QR) | Hanya Menunggu Konfirmasi, Diterima, dan Selesai |

Tombol "Terima" dan "Selesai" sekarang ada di dalam stepper, jadi perlu tempat sendiri saat stepper disembunyikan.

## 6. Tugas
- [x] 1. API: migrasi, setelan outlet, dan respons transaksi.
- [x] 2. API: aturan status saat membuat, membayar, dan mengubah status, beserta tes.
- [x] 3. Web: form dan detail outlet.
- [x] 4. Web: daftar dan detail transaksi.
- [x] 5. Web: halaman pesanan pelanggan. Tanpa perubahan kode: halaman hanya menampilkan status saat ini, jadi otomatis mengikuti aturan server.
- [ ] 6. Mobile: form outlet, daftar, dan detail transaksi. Digabung dengan [Tahap 2c](cash-wallet-mobile.md) supaya layar transaksi diubah sekali.
- [ ] 7. Pemeriksaan akhir di browser dan perangkat. Browser sudah (2027-01-01); perangkat menunggu tugas 6.

Aplikasi mobile lama tetap jalan: di outlet yang setelannya mati, pesanan yang dibayar langsung tampil sebagai Selesai.

## 7. Selesai bila

| Skenario | Hasil |
|---|---|
| Setelan aktif | Semua alur sama seperti sebelumnya |
| Mati, bayar langsung di kasir | `selesai`, `completed_at` terisi |
| Mati, Bayar Nanti lalu dibayar | `diterima`, lalu `selesai` |
| Mati, menutup manual pesanan belum dibayar | Ditolak |
| Mati, pesanan lama `diproses` yang sudah lunas | Bisa ditekan "Selesai" |
| Mati, pesanan QR dikonfirmasi lalu dibayar | `selesai`, sesi pelanggan tertutup, pesanan berikutnya dibuat baru |
| Mati, pesanan QR dibayar sebelum dikonfirmasi | `selesai` |

## 8. Batas cakupan
Toko yang menyiapkan atau mengantar barang belakangan memakai setelan aktif. Label "Diproses" dan "Sampai" belum bisa diganti per outlet.
