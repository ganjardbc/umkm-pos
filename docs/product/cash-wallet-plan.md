# Rancangan Kas, Wallet, dan Petugas

Status: SEDANG DIKERJAKAN di branch `feat/cash-wallet`, belum dirilis. Tanggal: 2026-12-31, direvisi setelah ditinjau terhadap kode. Bagian 1 menggambarkan keadaan sebelum pengerjaan.

| Tahap | Status |
|---|---|
| 1. Kartu "Kasir aktif hari ini" | Selesai |
| 2a. Skema, migrasi, dan API | Selesai |
| 2b. Web merchant | Selesai |
| 2c. Mobile | Belum dikerjakan |
| 3. Kas & Rekening | Selesai (3a, 3b, 3c), belum dirilis |
| 4. Pembelian ke supplier | Selesai untuk API dan web merchant |
| 5. Kehadiran | Menunggu diminta |

Tahap 2 baru bisa dirilis setelah 2c selesai.
Tanda: **[kode]** terbukti dari kode. **[riset]** dari halaman publik kompetitor. **[terbuka]** masih perlu keputusan.

## 1. Masalah
Tabel `shifts` mencampur dua hal: uang di laci dan orang yang bertugas.

- Bila buka kasir tidak diwajibkan (`shift_required = false`), API menolak membuka shift, sehingga petugas tidak bisa dicatat. [kode]
- Kas masuk/keluar hanya bisa dicatat di dalam shift. Outlet tanpa buka kasir tidak bisa mencatat pengeluaran. [kode]
- Uang non-tunai (QRIS, debit, e-wallet) tidak punya tempat. Pemilik tidak bisa melihat uangnya ada di mana. [kode]
- `setoran_pemilik` dan belanja bahan sama-sama dicatat sebagai kas keluar, padahal artinya berbeda bagi laba. [kode]
- Beberapa shift bisa terbuka bersamaan di satu outlet, satu per user, walaupun lacinya mungkin hanya satu. [kode]

Loyverse memisahkan Shifts (uang) dan Time clock (orang) sebagai dua setelan. Square mencatat jam kerja sebagai Timecard. [riset]

## 2. Keputusan rancangan
1. **Uang dan orang dipisah.** Sesi kasir hanya mencatat uang.
2. **Wallet adalah tempat uang berada:** laci, rekening bank, atau saldo e-wallet. Satu laci sama dengan satu wallet tunai, jadi toko dengan dua laci cukup membuat dua wallet.
3. **Semua uang masuk dan keluar dicatat di satu tabel,** `wallet_entries`, termasuk penjualan dan refund.
4. **Satu sesi terbuka per wallet tunai.** Server yang menentukan sesinya, bukan aplikasi.
5. **Peserta dan serah terima dihapus.** Pergantian kasir dilakukan dengan tutup, hitung uang, lalu buka lagi.
6. **Yang boleh berjualan** adalah pengguna dengan izin `transaction.create` di outlet itu.
7. **Kehadiran ditunda.** Pemilik melihat petugas dari transaksi (Tahap 1). Lihat bagian 7.

Konsekuensi butir 5 dan 6: semua kasir berizin bisa memakai laci yang sedang terbuka. Penjual tiap transaksi tetap tercatat di `cashier_id`, tetapi tanggung jawab atas selisih tidak lagi dibatasi daftar peserta.

## 3. Struktur data

```mermaid
erDiagram
    merchants ||--o{ outlets : memiliki
    merchants ||--o{ wallets : memiliki
    outlets |o--o{ wallets : "tempat laci"
    outlets ||--o{ outlet_payment_wallets : mengatur
    wallets ||--o{ outlet_payment_wallets : "tujuan metode bayar"
    wallets ||--o{ wallet_entries : mencatat
    wallets ||--o{ cash_sessions : "khusus tunai"
    cash_sessions |o--o{ wallet_entries : "selama sesi"
    cash_sessions |o--o{ transactions : "dibayar di sesi"
    transactions |o--o{ wallet_entries : "bayar atau refund"
    outlets ||--o{ transactions : memiliki
    users |o--o{ transactions : "kasir"

    wallets {
        char id PK
        char merchant_id FK
        char outlet_id FK "kosong = milik merchant"
        varchar name
        varchar type "cash, bank, ewallet"
        boolean is_active
    }
    outlet_payment_wallets {
        char outlet_id PK
        varchar payment_method PK "cash, qris, e-wallet, debit"
        char wallet_id FK
    }
    wallet_entries {
        char id PK
        char merchant_id FK
        char wallet_id FK
        char outlet_id FK "boleh kosong"
        char cash_session_id FK "boleh kosong"
        char transaction_id FK "boleh kosong"
        char transfer_id "sama untuk dua sisi pindah dana"
        char reverses_entry_id FK "unik, boleh kosong"
        varchar direction "in, out"
        decimal amount "selalu positif"
        varchar category
        varchar note
        char client_ref "unik per merchant, boleh kosong"
        timestamp occurred_at
        char created_by FK
    }
    cash_sessions {
        char id PK
        char outlet_id FK
        char wallet_id FK
        char open_wallet_id "unik, kosong setelah tutup"
        char opened_by FK
        char closed_by FK
        timestamp opened_at
        timestamp closed_at
        decimal opening_cash
        decimal closing_cash
        decimal expected_cash
        decimal cash_difference
        boolean closed_by_system
    }
```

MySQL tidak punya indeks unik bersyarat. `open_wallet_id` berisi `wallet_id` selama sesi terbuka dan kosong setelah tutup, sehingga indeks uniknya mencegah dua sesi terbuka di laci yang sama.

### Perubahan tabel lama
| Sekarang | Menjadi |
|---|---|
| `shifts` | `cash_sessions` |
| `shift_cash_entries` | `wallet_entries` |
| `shift_audit_logs` | `cash_session_audit_logs` |
| `shift_participants` | dihapus |
| `transactions.shift_id`, `transactions.paid_shift_id` | satu kolom `cash_session_id`, diisi saat pembayaran untuk semua metode bayar |
| `outlets.shift_required` | `outlets.cash_session_required` |
| Izin `shift.*` | `cash_session.*`. Izin baru `wallet.*` menyusul di Tahap 3 |

`auto_close_time` dan `cash_out_daily_limit` tetap. Endpoint peserta, serah terima, dan metrik per peserta dihapus.

Jumlah transaksi per sesi berubah arti: dari sesi saat pesanan **dibuat** menjadi sesi saat pesanan **dibayar**. Pesanan yang belum dibayar tidak lagi menempel ke sesi. Peringatan saat tutup kasir menghitungnya per outlet.

`merchant_id` disimpan di `wallet_entries` seperti di `inventory_movements`. `client_ref` mencegah catatan manual ganda saat tombol diketuk dua kali. Beri indeks `(wallet_id, occurred_at)` untuk saldo dan laporan.

### Migrasi outlet yang sudah ada
Migrasi membuat "Laci Kasir", "Rekening", dan pemetaan semua metode bayar untuk **setiap** outlet yang sudah ada. Tanpa ini, pembayaran di outlet tersebut tidak punya tujuan.

Tambahkan juga `transaction_items.cost_snapshot`. Harga modal kini hanya ada di `products.cost` [kode], sehingga laba penjualan lama akan berubah setiap kali harga modal diubah. Data ini tidak bisa dipulihkan mundur, jadi sebaiknya mulai disimpan sejak Tahap 2 walaupun laporan laba belum dibuat.

## 4. Kategori catatan
Pengaruh ke laba ditentukan oleh kategori, bukan oleh arah uang.

| Kelompok | Kategori | Memengaruhi laba? |
|---|---|---|
| Pemasukan | `penjualan`, `pendapatan_lain` | Ya |
| Pengurang penjualan | `refund` | Ya |
| Pengeluaran | `gaji`, `sewa`, `listrik_air`, `operasional`, `lainnya` | Ya |
| Belanja stok | `belanja_stok` | Tidak langsung. Menjadi biaya saat barang terjual |
| Belanja bahan baku | `belanja_bahan` | Ya, saat dibayar. Stok tidak berubah |
| Pindah dana | `pindah_dana` | Tidak |
| Pemilik | `modal_masuk`, `ambil_pribadi` | Tidak |
| Koreksi | `saldo_awal`, `penyesuaian_saldo` | Tidak |
| Selisih laci | `selisih_kas` | Ya |

Alasan kas yang lama dipetakan sebagai berikut:

| Alasan lama | Kategori baru |
|---|---|
| `modal_tambahan`, `kembalian` | `modal_masuk` |
| `beli_bahan` | `belanja_stok` |
| `operasional` | `operasional` |
| `setoran_pemilik` | `ambil_pribadi`, atau `pindah_dana` bila uangnya disetor ke rekening usaha |
| `lainnya` (masuk) | `pendapatan_lain` |
| `lainnya` (keluar) | `lainnya` |

## 5. Aturan
**Saldo dan catatan**
- Saldo wallet adalah total masuk dikurangi total keluar. Saldo tidak disimpan terpisah.
- Catatan tidak diubah atau dihapus. Salah catat dikoreksi dengan catatan pembalik, lalu catatan yang benar.
- Bila saldo wallet sudah dihitung atau disesuaikan setelah catatan yang salah, kesalahannya sudah ikut tertutup oleh `selisih_kas` atau `penyesuaian_saldo`. Koreksinya harus menyertakan catatan lawan pada kategori itu sebesar perubahan bersihnya, supaya saldo tidak berubah dua kali.
- Koreksi untuk catatan dari sesi yang sudah ditutup tidak ditautkan ke sesi mana pun. Angka sesi lama tetap, dan sesi kasir yang sedang berjalan tidak terpengaruh.
- Pindah dana membuat dua catatan dalam satu transaksi database: keluar dari wallet asal, masuk ke wallet tujuan.
- Semua query dibatasi `merchant_id` dari JWT. Wallet, outlet, dan sesi pada satu catatan harus milik merchant yang sama.

**Penjualan**
- Pembayaran dan catatan `penjualan` disimpan dalam satu transaksi database. Pesanan yang belum dibayar dan transaksi Rp0 tidak membuat catatan.
- Wallet tujuan mengikuti `outlet_payment_wallets`. Bila outlet punya lebih dari satu laci aktif, perangkat memilih laci yang dipakai dan server memeriksa kepemilikannya.
- Outlet baru otomatis mendapat "Laci Kasir" untuk tunai dan "Rekening" untuk metode lain, jadi pemilik tidak perlu mengatur apa pun sebelum berjualan.

**Sesi kasir**
- Selama sebuah laci punya sesi terbuka, **semua** catatan di laci itu otomatis masuk ke sesinya, termasuk pindah dana dan pengambilan oleh pemilik. Pengecualiannya hanya catatan hasil hitung dan koreksi untuk sesi lama.
- Kas seharusnya = kas awal + catatan masuk - catatan keluar selama sesi itu.
- Bila kas awal berbeda dari saldo wallet, selisihnya dicatat sebagai `saldo_awal` jika laci itu belum pernah dibuka dan belum punya catatan `saldo_awal`. Setelah itu, selisihnya dicatat sebagai `selisih_kas`.
- Tambahan uang kembalian dicatat sebagai kas masuk setelah laci dibuka, bukan dengan menaikkan kas awal.
- Bila kas akhir berbeda dari kas seharusnya, dibuat catatan `selisih_kas`.
- Catatan hasil hitung kas awal dan kas akhir tidak ditautkan ke sesi agar tidak terhitung dua kali. Angkanya tersimpan di sesi.
- Tutup otomatis tidak menghitung uang, jadi tidak membuat catatan `selisih_kas`. Bila ada selisih saat laci dibuka lagi, layar menampilkan "sesi sebelumnya belum dihitung" supaya selisihnya tidak dibebankan ke kasir yang baru membuka.
- Setelah tutup kasir, uang laci tetap boleh dipindahkan atau diambil, misalnya untuk setoran ke bank. Catatannya tidak ditautkan ke sesi.
- Kas seharusnya tetap tersembunyi dari kasir sebelum kas akhir diisi.
- Bila `cash_session_required = false`, sesi tidak bisa dibuka, sama seperti sekarang. Uang tunai tetap tercatat di wallet tanpa sesi. Setelan ini tidak bisa dimatikan selama masih ada sesi terbuka.

**Batas kas keluar harian**
- Menghitung semua uang keluar dari laci, kecuali `refund`, `selisih_kas`, dan catatan pembalik. Pengecualian ditentukan oleh kategori, bukan awalan teks "Refund #" seperti sekarang.

**Refund**
- Wallet yang menerima pembayaran menjadi pilihan awal. Kasir dapat memilih wallet lain, misalnya pembayaran QRIS yang dikembalikan tunai.
- Refund tunai mengikuti aturan sesi laci yang dipilih. Bila sesi diwajibkan dan laci itu tidak punya sesi terbuka, refund tunai ditolak.
- Catatan penjualan asli tetap ada. Refund selalu menjadi catatan baru, termasuk bila terjadi di sesi yang sama.

## 6. Tahapan
### Tahap 1: Kartu "Kasir aktif hari ini"
- Dashboard web menampilkan nama kasir, jumlah transaksi, dan waktu transaksi terakhir di outlet aktif.
- Sumbernya `transactions.cashier_id`. Pada pesanan bayar-nanti, isinya adalah penerima pembayaran. Pembuat pesanan (`user_id`) tidak ditampilkan.
- Hanya transaksi yang sudah dibayar dan tidak batal. Hari mengikuti WIB dan memakai `created_at`, karena waktu bayar belum disimpan. Pesanan kemarin yang dibayar hari ini belum terhitung. Setelah Tahap 2, pakai `wallet_entries.occurred_at`.
- Tampil baik saat buka kasir diwajibkan maupun tidak.

### Tahap 2: Fondasi uang
- Tabel di bagian 3, perubahan pembayaran, refund, buka dan tutup kasir, serta penghapusan peserta dan serah terima.
- Dikerjakan dalam satu branch dan dirilis bersamaan, karena kontrak API berubah:
  - **2a:** [skema, migrasi, dan API](cash-wallet-api.md);
  - **2b:** [web merchant](cash-wallet-web-merchant.md);
  - **2c:** [mobile](cash-wallet-mobile.md).
- Setoran dari laci ke Rekening dan pengambilan pribadi ikut di tahap ini, juga setelah tutup kasir. Tanpa itu, uang yang disetor akan terbaca sebagai selisih saat laci dibuka lagi.
- Setiap outlet masih punya satu laci. Tambah laci dan memilih laci menyusul di Tahap 3.
- Katalog pelanggan, tutup otomatis, laporan harian kasir, audit log, seed, dan izin peran ikut disesuaikan.
- Selesai bila: saldo laci sama dengan hitungan sesi untuk penjualan tunai, kas masuk/keluar, dan refund; dua sesi tidak bisa terbuka di laci yang sama; outlet tanpa buka kasir tetap mencatat uangnya; outlet lama bisa langsung menerima pembayaran setelah migrasi; pembukaan pertama tidak memengaruhi laba; setoran setelah tutup tidak menimbulkan selisih.

### Tahap 3: Kas & Rekening
Rancangan rinci: [cash-wallet-stage3.md](cash-wallet-stage3.md).

- Halaman daftar wallet beserta saldo, form saldo awal, pemasukan, pengeluaran, pindah dana, dan sesuaikan saldo.
- Tambah dan ubah wallet, serta memilih laci bila outlet punya lebih dari satu.
- Koreksi dengan catatan pembalik. Koreksi catatan lama tidak boleh mengubah saldo yang sudah dihitung.
- Laporan arus kas per periode, wallet, dan kategori.
- Nama menu "Kas & Rekening", bukan "Wallet", agar tidak tertukar dengan metode bayar e-wallet.

### Tahap 4: Pembelian ke supplier
Rancangan rinci: [cash-wallet-stage4.md](cash-wallet-stage4.md).

- Barang masuk menambah stok, memperbarui harga modal, dan mencatat `belanja_stok` saat dibayar, termasuk pembelian tempo.

### Tahap 5: Kehadiran, bila diminta
- Lihat bagian 7.

## 7. Kehadiran
Transaksi cukup untuk mengetahui siapa yang berjualan. Kehadiran baru diperlukan bila pemilik ingin mengetahui staf yang tidak berjualan (koki, pelayan, gudang), jam kerja, atau dasar gaji.

Bila dibuat:
- tabel `attendances` berisi outlet, user, jam masuk, dan jam pulang, tanpa relasi ke sesi kasir atau transaksi;
- opsional per outlet dan bawaannya mati;
- tidak menghalangi penjualan;
- yang lupa absen pulang ditandai dan dikoreksi pemilik. Sistem tidak menebak jam pulang.

## 8. Batas cakupan
- **Masuk:** wallet, pemasukan, pengeluaran, pindah dana, arus kas.
- **Nanti:** pembelian ke supplier, utang dan piutang, laba rugi.
- **Tidak dikerjakan:** jurnal debit-kredit, neraca, sinkronisasi bank, pajak, payroll.

Saldo wallet adalah catatan aplikasi, bukan saldo bank. Dana QRIS dapat cair belakangan dan terpotong biaya, jadi selisihnya dicatat lewat "Sesuaikan saldo". Jangan diklaim sebagai saldo bank langsung.

## 9. Risiko
- Migrasi Tahap 2 menghapus tabel shift lama. Rencana ini menganggap belum ada pengguna. **Isi database produksi harus diperiksa sebelum migrasi dijalankan.** Bila ada data nyata, diperlukan migrasi data.
- Push ke `main` dapat menjalankan deploy lewat CI. Tahap 2 sebaiknya dikerjakan di branch sampai API, web, dan mobile siap bersama.
- Aplikasi mobile versi lama tidak akan cocok dengan API baru.

## 10. Keputusan yang masih terbuka
1. **[diputuskan]** Saldo dan catatan wallet selain laci hanya untuk owner dan manager. Kasir hanya mencatat kas masuk/keluar di laci.
2. **[diputuskan]** Pengeluaran boleh membuat saldo wallet minus, dengan peringatan.
3. **[diputuskan]** Pemilik bisa menambah kategori sendiri. Karena pengaruh ke laba ditentukan kategori (bagian 4), rancangan Tahap 3 harus menetapkan kelompok tiap kategori baru.
4. **[terbuka]** Bagaimana belanja bahan baku dihitung di laba rugi? `belanja_stok` baru menjadi biaya lewat harga modal produk. Kafe yang tidak mengisi harga modal akan terlihat terlalu untung. Harus diputuskan sebelum laporan laba rugi dibuat, tidak menghalangi Tahap 2. Pencatatannya sudah diputuskan di [rancangan Tahap 4](cash-wallet-stage4.md), bagian 10; cara laba rugi menghindari hitungan ganda belum.
