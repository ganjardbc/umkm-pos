# Tahap 2a: API untuk Kas dan Wallet

Status: SEDANG DIKERJAKAN di branch `feat/cash-wallet` (A1 sampai A9 selesai). Tanggal: 2026-12-31.
Aturan bisnis ada di [cash-wallet-plan.md](cash-wallet-plan.md). Dokumen ini hanya mengatur cara mengerjakannya. Lanjutannya: [web merchant (2b)](cash-wallet-web-merchant.md) dan [mobile (2c)](cash-wallet-mobile.md).

## 1. Hasil yang dituju
- Setiap pembayaran, refund, dan uang keluar-masuk laci tercatat di `wallet_entries`.
- Sesi kasir hanya mencatat uang. Peserta dan serah terima tidak ada lagi.
- Server menentukan sesi kasir. Aplikasi tidak lagi mengirim `shift_id`.

**Tidak termasuk (Tahap 3):** membuat atau mengubah wallet, melihat saldo, laporan arus kas, sesuaikan saldo, catatan pembalik, dan memilih laci di perangkat. Pada Tahap 2 setiap outlet punya tepat satu laci.

Keputusan yang masih terbuka di rencana utama tidak menghalangi tahap ini, karena saldo belum ditampilkan ke siapa pun.

## 2. Kontrak API
Semua path diawali `/api/v1`. Izin diperiksa di outlet terkait.

| Endpoint | Izin | Keterangan |
|---|---|---|
| `GET /cash-sessions/outlet/:outlet_id/active` | `cash_session.read` | Status kasir dalam satu panggilan, lihat di bawah |
| `GET /cash-sessions` | `cash_session.read` | Riwayat, dengan filter dan halaman seperti `GET /shifts`. `outlet_id` wajib, supaya izin diperiksa di outlet itu |
| `GET /cash-sessions/:id` | `cash_session.read` | Detail sesi, catatan, dan total |
| `POST /cash-sessions` | `cash_session.create` | `{ outlet_id, opening_cash, wallet_id? }` |
| `PATCH /cash-sessions/:id/close` | `cash_session.update` | `{ closing_cash }` |
| `GET /cash-sessions/outlet/:outlet_id/daily-report` | `cash_session.read` | Bentuk laporan tetap, sumber datanya berubah |
| `GET /cash-sessions/:id/audit-log` | `cash_session.read` | Tetap |
| `GET /wallets?outlet_id=` | `cash_session.read` atau `transaction.cancel` | `id`, `name`, `type` saja, **tanpa saldo** |
| `POST /wallets/:id/entries` | `cash_session.update` | Uang keluar-masuk laci, lihat di bawah |

**Status kasir** (`/active`):
```json
{
  "cash_session_required": true,
  "session": null,
  "last_closing_cash": 250000,
  "suggested_opening_cash": 150000,
  "previous_uncounted": false
}
```
`session` berisi sesi yang terbuka atau `null`. `previous_uncounted` bernilai `true` bila sesi terakhir ditutup otomatis. `suggested_opening_cash` adalah saldo laci, termasuk uang yang dipindahkan setelah tutup. Pakai nilai ini untuk mengisi kas awal. Nilainya `null` pada pembukaan pertama dan setelah tutup otomatis, supaya kasir menghitung sendiri.

**Catat uang laci** (`POST /wallets/:id/entries`):
```json
{
  "direction": "out",
  "category": "pindah_dana",
  "amount": 800000,
  "note": "Setor ke bank",
  "to_wallet_id": "uuid, wajib hanya untuk pindah_dana",
  "client_ref": "uuid"
}
```
- Hanya untuk wallet tunai pada tahap ini.
- Masuk: `modal_masuk`, `pendapatan_lain`. Keluar: `belanja_stok`, `belanja_bahan`, `operasional`, `ambil_pribadi`, `pindah_dana`, `lainnya`.
- Boleh dipakai saat sesi terbuka maupun setelah tutup. Server yang menautkannya ke sesi. Tanpa ini, setoran setelah tutup akan terbaca sebagai selisih saat laci dibuka lagi.
- Jangan mengembalikan saldo, karena itu membocorkan kas seharusnya ke kasir. Uang keluar yang melebihi isi laci ditolak (400) tanpa menyebut isinya. Kasir masih bisa menebaknya dari penolakan; risiko ini diterima supaya salah ketik tidak membuat laci minus.

**Perubahan endpoint lain**

| Endpoint | Perubahan |
|---|---|
| Buat transaksi, bayar transaksi | `shift_id` dihapus dari permintaan. Respons memakai `cash_session_id` |
| Batalkan transaksi | Tambah `refund_wallet_id` opsional. Bila kosong, memakai wallet penerima pembayaran |
| Outlet | `shift_required` menjadi `cash_session_required` |
| Status katalog pelanggan | `shift_required` menjadi `cash_session_required`, `shift_id` dihapus, `is_open` tetap |

**Dihapus:** semua `/shifts/*`, termasuk peserta, serah terima, metrik peserta, shift per user, dan setelan outlet.

## 3. Rancangan teknis
- `ShiftsModule` menjadi `CashSessionsModule`. Modul baru: `WalletsModule`.
- Satu fungsi menulis catatan: `WalletsService.recordEntry(tx, ...)`. Pembayaran, refund, kas manual, dan hasil hitung **wajib** melewatinya. Fungsi ini memeriksa kepemilikan, mengunci sesi terbuka (`SELECT ... FOR UPDATE`), menautkan sesi, lalu menulis.
- Penguncian mencegah pembayaran masuk ke sesi yang sedang ditutup. Tutup kasir mengunci baris yang sama.
- Pembayaran dan catatannya berada dalam satu transaksi database. Bila salah satu gagal, keduanya batal.
- Indeks unik `(transaction_id, category)` mencegah penjualan atau refund tercatat dua kali. Indeks unik `(merchant_id, client_ref)` mencegah catatan manual ganda.
- Kas seharusnya dihitung dari `wallet_entries` milik sesi, tidak lagi dari `transactions`.

## 4. Tugas
Kerjakan berurutan kecuali disebutkan lain.

### [x] A1. Skema dan migrasi tambahan
- Migrasi `20261231000000_add_wallets_and_cash_sessions` hanya **menambah**, sehingga API lama tetap berjalan selama A2 sampai A7 dikerjakan.
- Tabel baru: `wallets`, `outlet_payment_wallets`, `wallet_entries`, `cash_sessions`, `cash_session_audit_logs`. Kolom baru: `transactions.cash_session_id` dan `transaction_items.cost_snapshot`.
- Setiap outlet yang ada mendapat "Laci Kasir" dan "Rekening". Metode `cash`, `qris`, `e-wallet`, dan `debit` sudah terpetakan.
- Database menolak dua sesi terbuka di laci yang sama, nominal nol atau negatif, dan `client_ref` ganda.
- Diuji di salinan database lokal. Migrasi dari database **kosong** gagal sejak `20261124000000_shift_cash_controls`, sebelum migrasi ini: beberapa berkas `.sql` lama berada langsung di `prisma/migrations`, sehingga tidak dijalankan Prisma. Ini masalah lama dan perlu diperbaiki terpisah.

### [x] A2. Modul wallet
- `recordEntry`, wallet bawaan, `GET /wallets`, dan konstanta kategori beserta pengaruhnya ke laba.
- Panggil pembuatan wallet bawaan dalam transaksi database yang sama di tiga tempat outlet dibuat: `auth/auth.service.ts`, `outlets/outlets.service.ts`, `admin/outlets/admin-outlets.service.ts`.
- **Selesai bila:** tes membuktikan wallet merchant lain ditolak, catatan Rp0 tidak dibuat, dan `client_ref` yang sama hanya menghasilkan satu catatan.

### [x] A3. Sesi kasir
- Modul baru `src/cash-sessions`: buka, tutup, status aktif, daftar, detail, laporan harian, audit log, dan tutup otomatis. `cash_sessions` sudah dikenali decorator `OutletFrom`.
- Buka mencatat `saldo_awal` atau `selisih_kas`, dan tutup mencatat `selisih_kas`.
- Modul `shifts` dan `metrics` **belum dihapus**, karena pembayaran masih memakainya. Penghapusan dipindah ke A7.
- Daftar kasir di respons detail tidak memuat penjualan, supaya kas seharusnya tidak bisa dihitung dari daftar itu.
- Diuji di salinan database: dari empat permintaan buka bersamaan hanya satu yang berhasil.

### [x] A4. Pembayaran
- Penjualan POS dan pembayaran pesanan mencatat `penjualan` di wallet sesuai metode bayar, dalam transaksi database yang sama. Sesi laci dikunci di dalam transaksi itu.
- Metode bayar di luar `outlet_payment_wallets` ditolak. `shift_id` dari aplikasi lama ditolak.
- Pesanan katalog pelanggan kini mengecek sesi kasir, bukan shift. Status katalog tidak lagi memuat `shift_id`.
- Harga modal disimpan di `transaction_items.cost_snapshot`.
- Pembatalan penjualan **belum** mengurangi wallet sampai A5.

### [x] A5. Refund
- Pembatalan penjualan menulis catatan `refund` dari wallet penerima, atau dari `refund_wallet_id`.
- Refund tunai ditolak bila sesi diwajibkan dan laci belum dibuka. Pesanan belum dibayar tidak membuat catatan.
- Transaksi tanpa catatan `penjualan` (dibuat sebelum migrasi) dibatalkan tanpa refund di catatan.
- Pembatalan ganda atau bersamaan ditolak (409 bila bersamaan).

### [x] A6. Catat uang laci
- `POST /wallets/:id/entries` untuk laci, saat sesi terbuka maupun setelah tutup. `client_ref` opsional berbentuk UUID.
- Pindah dana menulis dua catatan dengan `transfer_id` yang sama dalam satu transaksi database.
- Batas harian menghitung uang keluar selain `refund`, `selisih_kas`, `saldo_awal`, dan `penyesuaian_saldo`. Setoran (`pindah_dana`) dan `ambil_pribadi` ikut dihitung.
- Kas keluar dan setoran yang melebihi isi laci ditolak, tanpa menyebut isinya. Pencatatan owner/manager lewat Kas & Rekening tetap boleh membuat saldo minus.
- Diuji di salinan database: setoran setelah tutup lalu buka lagi tanpa selisih, dan empat kas keluar bersamaan tidak melewati batas.

### [x] A7. Bagian yang ikut terdampak
- `src/shifts`, `src/metrics`, `src/audit-logs`, dan tes migrasi shift lama dihapus.
- Outlet tidak bisa mematikan buka/tutup kasir selama ada sesi terbuka.
- `prisma/seed.ts` membuat wallet bawaan dan tidak lagi membuat shift contoh. Diuji di skema kosong, dua kali berjalan.
- Dokumentasi API, ERD, dan CLAUDE.md diperbarui.
- Sisa nama `shift` di `apps/api/src` disengaja sampai A8: `shift_required`, kode izin `shift.*`, dan `/catalog/shift-status`.

### [x] A8. Migrasi pembersihan
- Migrasi `20261231010000_cash_session_cleanup` menghapus empat tabel shift lama serta `transactions.shift_id` dan `paid_shift_id`. **Riwayat shift lama hilang.**
- `outlets.shift_required` menjadi `cash_session_required`, dan kode izin `shift.*` menjadi `cash_session.*` pada baris yang sama.
- Diuji di salinan database lokal: 196 pemberian izin, nilai setelan outlet, dan jumlah transaksi sama sebelum dan sesudah.
- Nama rute `/catalog/shift-status` tetap.

### [x] A9. Pemeriksaan akhir
```bash
pnpm --filter umkm-pos-api lint:ci
pnpm --filter umkm-pos-api test
pnpm --filter umkm-pos-api build
```
Skenario uji menyeluruh, laci baru dengan kas awal Rp200.000:

| Langkah | Kas seharusnya |
|---|---|
| Buka kasir Rp200.000 | 200.000 |
| Jual tunai Rp50.000 | 250.000 |
| Jual QRIS Rp30.000 | 250.000 |
| Belanja Rp20.000 | 230.000 |
| Refund penjualan QRIS secara tunai Rp30.000 | 200.000 |
| Tutup, uang terhitung Rp195.000 | selisih -5.000 |
| Setor Rp100.000 ke Rekening setelah tutup | saldo laci 95.000 |
| Buka lagi Rp95.000 | tanpa selisih |

Hasil 2026-12-31: lint, 317 tes, dan build lolos. Semua langkah skenario cocok, dijalankan lewat API di salinan database lokal yang dimigrasi, pada outlet baru.

**Peran pemilik di outlet baru (diperbaiki):** dulu `POST /outlets` tidak memberi pemilik peran di outlet baru, sehingga outlet itu tidak ada di data login, `X-Outlet-Id` ditolak, kas seharusnya tersembunyi, dan pembatalan meminta PIN. Sekarang perannya dibuat bersama outlet, dan migrasi `20261231020000_owner_roles_all_outlets` melengkapi outlet yang sudah ada. Pemilik perlu login ulang agar outlet baru muncul.

## 5. Rilis
1. **Periksa isi database produksi.** Bila ada data nyata, berhenti dan rancang migrasi datanya lebih dulu.
2. Cadangkan database. DDL MySQL tidak bisa dibatalkan bila migrasi gagal di tengah.
3. Pastikan 2b dan 2c sudah siap di branch yang sama. Push ke `main` menjalankan deploy, dan skrip deploy API menjalankan migrasi.
4. Naikkan `MOBILE_MIN_VERSION` di server agar aplikasi lama diminta memperbarui.
5. Semua pengguna perlu login ulang, karena kode izin lama tersimpan di perangkat sejak login.

## 6. Perbedaan yang akan terlihat
Laporan penjualan menghitung pesanan yang belum dibayar dan memakai waktu pesanan **dibuat**. Catatan wallet hanya berisi pesanan yang **sudah dibayar**, pada waktu dibayar. Kedua angka bisa berbeda. Tahap ini tidak mengubah laporan penjualan.
