# Tahap 2c: Mobile untuk Kas dan Wallet

Status: M1–M7 SELESAI di kode (2027-01-01). M8 sebagian: `typecheck`, `check`, bundle Android, versi 1.1.0, dan cek tampilan di simulator iOS sudah; skenario interaktif di bawah, build rilis, dan `MOBILE_MIN_VERSION` belum. Tanggal: 2026-12-31, diperbarui 2027-01-01 mengikuti web merchant saat ini, termasuk [lacak proses pesanan](order-tracking.md) (commit `4e1931e`).
Aturan bisnis: [cash-wallet-plan.md](cash-wallet-plan.md). Kontrak API: [cash-wallet-api.md](cash-wallet-api.md). Path di bawah relatif terhadap `apps/mobile/src`.

## 1. Hasil yang dituju
Perilaku, istilah, dan kategori sama dengan web merchant saat ini. [Dokumen web merchant](cash-wallet-web-merchant.md) hanya mencakup Tahap 2. Untuk hal yang berubah sesudahnya, acuannya dokumen ini dan kode `apps/merchant`. Aplikasi versi lama diminta memperbarui, karena tidak cocok dengan API baru.

**Termasuk:** buka/tutup kasir, kas laci, refund dari wallet lain, memilih laci bila outlet punya lebih dari satu, diskon untuk Bayar Nanti, dan setelan "Lacak proses pesanan" per outlet (bagian 2, tugas M6b).

**Menyusul (2027-01-01), di luar M1–M8:** menu "Kas & Rekening" (saldo, catat, pindah dana, sesuaikan, koreksi, kelola wallet dan kategori, arus kas) dan Pembelian (catat, detail, bayar, ubah, batal, hubungkan belanja, supplier, laporan, utang jatuh tempo, riwayat harga beli). Kode di `modules/wallet` dan `modules/purchase`. `typecheck`, `check`, bundle Android, dan payload ke API lokal sudah; layar daftar dan form sudah dilihat di simulator iOS; detail, lembar isian, dan perangkat fisik belum diuji.

## 2. Perubahan layar

| Layar | Sekarang | Menjadi |
|---|---|---|
| Tab "Shift" | Status, peserta, serah terima | Dihapus. Status laci pindah ke tab Kasir, seperti di web |
| Kasir | Terkunci bila bukan peserta | Terkunci hanya bila sesi diwajibkan dan laci belum dibuka, atau laci belum dipilih. Saat terkunci menampilkan status laci dan tombol buka. Riwayat dan Kas Laci dibuka dari sini |
| Kasir, Buka/Tutup, Kas Laci | Satu laci | Pilihan laci, hanya bila ada lebih dari satu |
| Keranjang | Diskon mematikan Bayar Nanti | Bayar Nanti boleh berdiskon |
| Kas Laci | Alasan lama | Kas seharusnya beserta rinciannya, kategori baru dan kategori buatan sendiri, setor ke Rekening dan ambil pribadi |
| Tutup kasir | Ringkasan | Ringkasan, ditambah "Setor / Ambil Uang" |
| Detail transaksi | Batalkan dengan alasan dan PIN | Ditambah "Uang dikembalikan dari" bila sudah dibayar, dan pilihan laci saat membayar |
| Home dan Dashboard | Jumlah kasir aktif, kartu Kas Laci | Jumlah laci yang buka, kartu Kas Laci mengikuti laci perangkat ini |

Pengguna tanpa izin `transaction.create` tetap harus bisa melihat status laci di tab Kasir bila punya izin `cash_session.*`.

### Memilih laci
- `GET /cash-sessions/outlet/:id/active` menerima `wallet_id` dan mengembalikan daftar laci (`drawers`) tanpa saldo.
- Pilihan diingat per perangkat dan per outlet. Bila ada lebih dari satu laci dan belum dipilih, jangan menjual dan jangan tampilkan sesi laci utama sebagai milik perangkat ini.
- Bila laci yang diingat ditolak API (400), lupakan pilihannya dan minta pilih lagi.
- `cash_wallet_id` dikirim saat membuat transaksi yang langsung dibayar dan saat membayar pesanan, untuk semua metode bayar. Pesanan Bayar Nanti tidak mengirimnya.
- `POST /cash-sessions` menerima `wallet_id`.

### Lacak proses pesanan
Aturan lengkap: [order-tracking.md](order-tracking.md). API dan web sudah selesai; mobile hanya menyesuaikan tampilan.

- `POST /outlets` dan `PATCH /outlets/:id` menerima `order_tracking_enabled` (bawaan `true`).
- `GET /transactions` dan `GET /transactions/:id` membawanya di **`outlets.order_tracking_enabled`** (di dalam objek outlet, bukan di akar transaksi). Bila tidak ada, anggap `true`. Jangan mengandalkan `GET /outlets`, karena kasir bisa tidak punya izin `outlet.read`.
- Server yang menentukan status. Setelah membayar atau mengubah status, muat ulang transaksinya.

Saat setelan mati:

| Layar | Menjadi |
|---|---|
| Form outlet | Saklar "Lacak proses pesanan": "Matikan untuk toko yang barangnya langsung dibawa pembeli. Pesanan yang dibayar langsung selesai." |
| Detail outlet | Baris "Lacak Pesanan": Aktif atau Nonaktif |
| Daftar transaksi | Chip filter status disembunyikan |
| Daftar dan detail transaksi | Tombol proses dan sampai tidak ada. "Terima Pesanan" tetap untuk `menunggu_konfirmasi`. "Selesaikan Pesanan" hanya untuk `diterima`, `diproses`, atau `sampai` yang sudah dibayar |
| Detail transaksi | `OrderStatusStepper` disembunyikan. Tombolnya sekarang ada di dalam stepper, jadi perlu tempat sendiri di layar detail |

Aplikasi yang belum diperbarui masih menampilkan "Mulai Proses" di outlet yang setelannya mati, dan server menolaknya.

## 3. Tugas
API yang dibutuhkan sudah ada. Acuan perilaku untuk tiap tugas adalah kode web merchant di `apps/merchant/src/modules/cash-session` dan `modules/cashier`.

### [x] M1. Modul dan layanan
- Pindahkan `modules/shift` ke `modules/cash-session`. Hapus tab `app/(tabs)/shift.tsx` dan pindahkan `app/shift/*` ke `app/cash-session/*`. Sesuaikan `TabsLayout`, `RootLayout`, `TabIcon`, dan path di skrip `check` pada `package.json`.
- Ganti izin menjadi `cash_session.*`, termasuk di `modules/cashier/services/rbac.ts`.
- Satu fungsi mengambil `/active`, dipakai semua layar, beserta laci yang dipilih perangkat ini. Kas awal diisi dari `suggested_opening_cash`.
- **Selesai bila:** tidak ada lagi pemanggilan `/shifts`.

### [x] M2. Gerbang kasir
- Bergantung pada M1. Ubah `ShiftGate.tsx` menjadi satu panggilan `/active`. Hapus keadaan "dipakai orang lain" dan pengambilan peserta.
- Tambahkan pilihan laci. Layar terkunci menampilkan status laci, tombol buka, serta jalan ke Riwayat dan Kas Laci.
- Pertahankan pemeriksaan ulang saat layar dibuka, tombol coba lagi, dan layar untuk pengguna tanpa izin membuka kasir.
- **Selesai bila:** kasir kedua bisa langsung berjualan di laci yang terbuka.

### [x] M3. Keranjang dan pembayaran
- Bergantung pada M2. Hapus `shift_id` dari `helpers/cart.ts`, `cart-context.tsx`, `Cart.tsx`, dan `Payment.tsx`.
- Kirim `cash_wallet_id` sesuai aturan di bagian 2.
- Bayar Nanti boleh berdiskon: kirim `discount_type` dan `discount_value` pada pesanan `pending`, dan hapus blokir serta teks "Bayar Nanti tidak tersedia" di `Cart.tsx`. Item yang ditambahkan ke pesanan lama mengikuti diskon pesanan itu di server.
- Bila sesi ditutup dari perangkat lain, tampilkan pesan server dan **pertahankan isi keranjang**.
- Pengiriman ulang pesanan yang hasilnya belum pasti sudah ada di `cart-context.tsx`. Pastikan tetap berjalan, termasuk dengan `cash_wallet_id` yang sama.
- **Selesai bila:** `cart.check.ts` memastikan permintaan tidak memuat `shift_id`, memuat `cash_wallet_id` hanya untuk pesanan yang dibayar, membawa diskon pada Bayar Nanti, dan pengulangan memakai `client_ref` yang sama.

### [x] M4. Layar Buka/Tutup Kasir
- Bergantung pada M1. Ubah layar utama, Riwayat, Detail, lembar buka, dan lembar tutup.
- Hapus `Participants.tsx` dan serah terima. Tampilkan pembuka dan penutup kasir.
- Tambahkan pesan "Sesi sebelumnya belum dihitung" dan pilihan laci di lembar buka kasir.
- **Selesai bila:** buka, tutup, dan riwayat berjalan tanpa data peserta.

### [x] M5. Catat uang laci
- Bergantung pada M4. Ubah `CashDrawerPage.tsx`: kas seharusnya beserta rinciannya (termasuk penjualan tunai) dan daftar catatan terbaru di atas. Tanpa izin `cash_session.view_expected`, kas seharusnya dan penjualan tunai tidak tampil.
- Kategori masuk: `modal_masuk`, `pendapatan_lain`. Keluar: `belanja_stok`, `belanja_bahan`, `operasional`, `pindah_dana` (dengan `to_wallet_id` selain laci), `ambil_pribadi`, `lainnya`.
- Tambahkan kategori buatan sendiri dari `GET /entry-categories` yang aktif dan sesuai arahnya. Kirim sebagai `category_id`.
- Setor dan ambil uang juga tersedia setelah tutup.
- Kas keluar yang melebihi isi laci atau batas harian ditolak server. Tampilkan pesannya dan pertahankan isian form.
- Kirim `client_ref` yang tetap sama saat permintaan yang gagal diulang, dan ganti bila isiannya diubah.
- **Selesai bila:** hasilnya sama dengan Kas Laci di web.

### [x] M6. Transaksi dan refund
- Bergantung pada M1. Ubah `TransactionDetail.tsx`: hapus `shift_id` saat membayar, kirim `cash_wallet_id` (tanyakan lacinya dulu bila belum dipilih), dan tambah pilihan wallet refund.
- **Selesai bila:** pembayaran QRIS bisa dikembalikan tunai, dan pilihan itu tidak muncul untuk pesanan yang belum dibayar.

### [x] M6b. Lacak proses pesanan
- Dikerjakan bersama M6 supaya layar transaksi diubah sekali.
- `outlet/helpers/form.ts`, `outlet/pages/OutletForm.tsx`, `outlet/pages/OutletDetail.tsx`: saklar dan barisnya.
- `transaction/helpers/order.ts`: `nextStatus` mengikuti tabel di bagian 2. Acuan: `nextOrderStatus` di `apps/merchant/src/modules/transaction/helpers/order.ts`.
- `TransactionCard.tsx`, `Transactions.tsx`, `TransactionDetail.tsx`, `OrderStatusStepper.tsx`: sembunyikan chip dan stepper, pindahkan tombolnya.
- **Selesai bila:** `order.check.ts` memastikan untuk outlet tanpa pelacakan: `menunggu_konfirmasi` memberi "Terima Pesanan", pesanan belum dibayar tidak memberi aksi, dan `diproses` yang sudah dibayar memberi `selesai`.

### [x] M7. Bagian yang ikut terdampak
- `Landing.tsx`, `Dashboard.tsx`, laporan harian kasir, form dan detail outlet, `ShiftGuide.tsx`, tautan notifikasi yang mengarah ke tab Shift, serta helper dan berkas `check` terkait.
- **Selesai bila:** pencarian `shift` di `src` tidak menyisakan nama atau label lama.

### [ ] M8. Pemeriksaan akhir dan rilis
```bash
pnpm --filter @umkm-pos/mobile typecheck
pnpm --filter @umkm-pos/mobile check
```
CI mobile hanya berjalan di pull request. Bila branch digabung langsung ke `main`, kedua perintah ini harus dijalankan sendiri.

Uji di Android dan iOS:
Kontrak API untuk alur di bawah sudah dicek pada 2027-01-01 di server lokal memakai payload dari kode mobile (buka, jual, kirim ulang tanpa transaksi ganda, Bayar Nanti, catat kas, setor, refund tunai untuk QRIS, dua laci, kasir tidak melihat kas seharusnya, lacak pesanan mati, tutup). Diskon pada Bayar Nanti dan pesanan menu QR tidak ikut. Centang di bawah hanya setelah diuji di perangkat.

- [ ] Outlet dengan buka kasir: buka, jual, catat kas, refund, tutup, setor, buka lagi.
- [ ] Outlet tanpa buka kasir: langsung jual.
- [ ] Laci ditutup dari web saat keranjang di mobile masih terisi.
- [ ] Outlet dengan dua laci: perangkat diminta memilih, uang masuk ke laci yang dipilih, dan laci yang dinonaktifkan diminta pilih ulang.
- [ ] Outlet dengan satu laci: tidak ada pilihan laci.
- [ ] Bayar Nanti dengan diskon, lalu tambah item dan bayar.
- [ ] Kas keluar melebihi isi laci ditolak.
- [ ] Koneksi putus saat membayar, lalu dicoba lagi: hanya satu transaksi tercatat.
- [ ] Kasir tidak melihat kas seharusnya, pemilik melihatnya.
- [ ] Lacak pesanan mati: bayar langsung tampil Selesai; Bayar Nanti tampil Diterima lalu Selesai setelah dibayar; pesanan menu QR diterima lalu dibayar menjadi Selesai; chip dan stepper tidak ada.
- [ ] Lacak pesanan aktif: alur status sama seperti sebelumnya.

Rilis:
1. Naikkan versi di `app.json` dan siapkan build baru.
2. Setelah API dirilis, naikkan `MOBILE_MIN_VERSION` ke versi itu.
3. Pastikan aplikasi versi lama menampilkan permintaan memperbarui.
