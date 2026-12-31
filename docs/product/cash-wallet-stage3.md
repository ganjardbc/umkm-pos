# Tahap 3: Kas & Rekening (API dan web merchant)

Status: 3a selesai, belum dirilis. 3b selesai, belum dirilis. 3c selesai, belum dirilis. Tanggal: 2026-12-31.
Induk: [cash-wallet-plan.md](cash-wallet-plan.md). Mobile tidak termasuk.

## 1. Tujuan
Uang sudah tercatat sejak Tahap 2, tetapi pemilik belum bisa melihatnya. Setelah Tahap 3, owner dan manager bisa:

- melihat saldo laci, rekening, dan e-wallet;
- mencatat pemasukan, pengeluaran, dan pindah dana di luar kasir;
- mengisi saldo awal dan menyesuaikan saldo;
- mengoreksi salah catat;
- melihat arus kas per periode.

## 2. Keputusan
| Hal | Keputusan |
|---|---|
| Akses saldo dan catatan selain laci | Owner dan manager. Kasir tetap hanya mencatat kas masuk/keluar di laci, tanpa melihat saldo |
| Saldo minus | Boleh, dengan peringatan |
| Kategori | Pemilik bisa menambah sendiri |
| Nama menu | "Kas & Rekening" |

Peran `admin` tidak termasuk dalam keputusan akses, jadi tidak diberi izin `wallet.*`. Lihat pertanyaan terbuka 1.

## 3. Pembagian pekerjaan
Tahap ini dipecah tiga agar bisa dirilis satu per satu.

| Bagian | Isi | Alasan urutan |
|---|---|---|
| **3a** | Saldo, riwayat, pemasukan, pengeluaran, pindah dana, saldo awal, penyesuaian, kelola wallet dan tujuan metode bayar | Sudah berguna sendiri |
| **3b** | Kategori buatan sendiri, koreksi catatan, laporan arus kas | Butuh data dan layar dari 3a |
| **3c** | Lebih dari satu laci per outlet | Mengubah alur jualan, refund, dan buka kasir. Paling berisiko |

Sejak 3c, outlet boleh punya lebih dari satu wallet tunai (lihat bagian 7).

## 4. Data

### Wallet tingkat merchant
Kolom `wallets.outlet_id` sudah boleh kosong. Wallet tanpa outlet dipakai bersama, misalnya satu rekening untuk tiga outlet. Wallet tunai wajib punya outlet.

### Kategori buatan sendiri
Kategori buatan sendiri adalah **label di bawah kategori bawaan**, bukan kategori baru yang berdiri sendiri.

```
entry_categories
  id, merchant_id, name, direction ('in'|'out'), base_category, is_active

wallet_entries
  + category_id  (boleh kosong)
```

`wallet_entries.category` tetap berisi kategori bawaan. Pengaruh ke laba dan batas kas keluar harian mengikuti `base_category`, sehingga aturan yang sudah ada tidak berubah.

| Arah | Pilihan `base_category` | Teks di layar |
|---|---|---|
| Masuk | `pendapatan_lain` | Pemasukan usaha |
| Masuk | `modal_masuk` | Modal dari pemilik |
| Keluar | `gaji`, `sewa`, `listrik_air`, `operasional`, `lainnya` | Biaya usaha |
| Keluar | `belanja_stok` | Belanja barang dagangan |
| Keluar | `belanja_bahan` (sejak Tahap 4) | Belanja bahan baku |
| Keluar | `ambil_pribadi` | Diambil pemilik |

Contoh: kategori "Uang parkir" berada di bawah `operasional`, jadi otomatis dihitung sebagai biaya.

Kategori yang sudah dipakai tidak dihapus, hanya dinonaktifkan. `base_category` tidak bisa diubah setelah dipakai.

### Izin baru
| Kode | Untuk | Diberikan ke |
|---|---|---|
| `wallet.read` | Saldo, riwayat, laporan arus kas | owner, manager |
| `wallet.create` | Pemasukan, pengeluaran, pindah dana, saldo awal, penyesuaian | owner, manager |
| `wallet.manage` | Tambah/ubah wallet, tujuan metode bayar, kategori, koreksi | owner, manager |

Izin dan pemberiannya ditambahkan lewat migrasi, bukan hanya seeder. `prisma/seed.ts` ikut diperbarui.

**Batas akses per outlet.** Manager hanya melihat wallet di outlet tempat ia memegang izin itu. Wallet tingkat merchant hanya untuk owner. `PermissionGuard` tidak bisa menentukan outlet untuk wallet tanpa outlet atau daftar tanpa `outlet_id`, jadi pembatasan ini harus dilakukan di service dan wajib punya tes.

## 5. API

| Endpoint | Izin | Bagian |
|---|---|---|
| `GET /wallets/balances?outlet_id=` | `wallet.read` | 3a |
| `GET /wallets/:id/entries?date_from&date_to&page` | `wallet.read` | 3a |
| `POST /wallets/:id/movements` | `wallet.create` | 3a |
| `POST /wallets/:id/adjust` | `wallet.create` | 3a |
| `POST /wallets`, `PATCH /wallets/:id` | `wallet.manage` | 3a |
| `GET`/`PUT /outlets/:id/payment-wallets` | `wallet.manage` | 3a |
| `GET /entry-categories` | `wallet.read` atau `cash_session.update` | 3b |
| `POST`/`PATCH /entry-categories` | `wallet.manage` | 3b |
| `POST /wallet-entries/:id/reverse` | `wallet.manage` | 3b |
| `GET /reports/cash-flow` | `wallet.read` | 3b |

`GET /wallets` dan `POST /wallets/:id/entries` (dipakai kasir) tetap seperti sekarang dan tidak pernah mengembalikan saldo.

### Catat uang (`movements`)
Isi: `direction`, `category` atau `category_id`, `amount`, `to_wallet_id` (pindah dana), `note`, `occurred_at`, `client_ref`.

- Semua catatan tetap ditulis lewat `WalletsService.recordEntry`.
- Balasan menyertakan saldo terbaru. Bila saldo minus, web menampilkan peringatan; catatan tetap disimpan.
- Catatan di laci yang sesinya terbuka otomatis masuk ke sesi itu, sehingga kas seharusnya ikut berubah.
- `occurred_at` hanya untuk wallet non-tunai, tidak boleh di masa depan, dan tidak boleh sebelum penyesuaian saldo terakhir.

### Saldo awal dan penyesuaian (`adjust`)
Pengguna mengisi **saldo sebenarnya**, bukan selisihnya. Server menghitung selisih sambil mengunci wallet.

- Belum pernah ada `saldo_awal` dan belum pernah dihitung: dicatat sebagai `saldo_awal`.
- Selain itu: `penyesuaian_saldo`.
- Ditolak untuk laci yang sesinya terbuka. Hitungan laci dilakukan lewat tutup kasir.

### Koreksi (`reverse`)
- Membuat catatan lawan dengan `reverses_entry_id`. Satu catatan hanya bisa dikoreksi sekali (indeks unik sudah ada).
- `recordEntry` saat ini menolak arah yang tidak sesuai kategori, misalnya `operasional` masuk. Perlu pengecualian khusus untuk catatan koreksi.
- Pindah dana: kedua sisi dikoreksi sekaligus.
- Tidak berlaku untuk `penjualan` dan `refund` (batalkan transaksinya), `selisih_kas`, dan catatan koreksi itu sendiri.
- Bila sesudah catatan lama saldo sudah dihitung (tutup kasir dengan hitungan, atau penyesuaian), tambahkan catatan lawan pada `selisih_kas` atau `penyesuaian_saldo` agar saldo tidak berubah dua kali. Aturan lengkap ada di rancangan induk bagian 5.
- Koreksi untuk sesi yang sudah ditutup tidak ditautkan ke sesi mana pun.
- Catatan pembalik, dan catatan yang dibalik, tidak memakai jatah kas keluar harian.
- Batasan: hitungan saldo yang hasilnya sama persis tidak meninggalkan catatan, jadi pada rekening tanpa sesi koreksi sesudahnya tetap mengubah saldo.

### Kelola wallet
- Jenis (`cash`, `bank`, `ewallet`) tidak bisa diubah setelah ada catatan.
- Wallet hanya bisa dinonaktifkan bila saldonya nol, tidak menjadi tujuan metode bayar, dan tidak punya sesi terbuka.
- Metode `cash` hanya boleh menuju wallet tunai milik outlet itu. Metode lain menuju wallet non-tunai milik outlet atau merchant.

### Arus kas
- Dasar waktu `occurred_at`, hari WIB.
- Keluaran: saldo awal periode, total masuk dan keluar per kategori, saldo akhir periode, per wallet.
- `pindah_dana` tidak dijumlahkan sebagai pemasukan atau pengeluaran pada tampilan gabungan.
- Koreksi mengurangi kategori asalnya, bukan tampil sebagai pemasukan baru. Bila catatan asalnya di periode sebelumnya, kategori itu bisa bernilai minus.
- Pada gabungan, `transfer_net` hanya tidak nol bila sisi lain pindah dana di luar wallet yang ditampilkan.

## 6. Web merchant
Modul baru `modules/wallet`, menu "Kas & Rekening", hanya tampil bila punya `wallet.read`.

| Layar | Isi | Bagian |
|---|---|---|
| Daftar | Saldo per wallet dan total, tanda saldo minus, tombol Catat dan Pindah | 3a |
| Detail wallet | Riwayat dengan filter tanggal, Sesuaikan saldo | 3a |
| Form catat | Masuk/keluar, kategori, jumlah, tanggal, catatan | 3a |
| Kelola wallet | Tambah, ubah, nonaktifkan, tujuan tiap metode bayar | 3a |
| Kategori | Tambah dan nonaktifkan | 3b |
| Koreksi | Tombol pada baris riwayat, dengan konfirmasi | 3b |
| Laporan arus kas | Periode, wallet, kategori, unduh Excel (`report.export`) | 3b |

Dialog kas laci milik kasir ikut menampilkan kategori buatan sendiri pada 3b. Semua layar harus rapi di ponsel dan tema gelap.

## 7. Lebih dari satu laci (3c)

Untuk outlet dengan dua meja kasir atau lebih, masing-masing dengan laci dan hitungan uang sendiri. Outlet dengan satu laci tidak melihat perubahan apa pun.

### Yang sudah siap
Sesi kasir, catatan uang, tutup otomatis, laporan harian, refund tunai ke laci pilihan, dan hitungan "laci buka" di dashboard sudah bekerja per laci. Tidak perlu migrasi database.

### Yang sebelumnya menganggap satu laci
| Tempat | Sebelum 3c |
|---|---|
| Kelola wallet | Menolak laci kedua |
| Jualan dan bayar pesanan | Memakai sesi laci tujuan metode `cash`; uang tunai selalu masuk ke laci itu |
| Status kasir (`GET /cash-sessions/outlet/:id/active`) | Hanya laci tersebut |
| Layar kasir dan dashboard web | Satu status, tanpa pilihan laci |

### Aturan
1. Perangkat memilih laci dan mengirimnya sebagai `cash_wallet_id` saat membuat transaksi dan membayar pesanan, untuk **semua** metode bayar. Server memeriksa laci itu tunai, aktif, dan milik outlet tersebut.
2. `cash_wallet_id` boleh kosong hanya bila outlet punya satu laci aktif. Bila lebih dari satu dan kosong, ditolak dengan "Pilih laci kasir". Tanpa aturan ini uang bisa tercatat di laci yang salah tanpa ketahuan.
3. Tunai: uang masuk ke laci yang dipilih. Bila outlet mewajibkan buka kasir, laci itu harus sedang dibuka.
4. Non-tunai: uang tetap masuk ke wallet sesuai pengaturan metode bayar. Transaksi dicatat pada sesi laci yang dipilih bila sedang dibuka, supaya laporan per sesi benar.
5. Pesanan bayar nanti: cukup ada satu laci yang dibuka di outlet (hanya bila buka kasir diwajibkan). Sesi dan laci ditentukan saat pembayaran.
6. Laci untuk `cash` di pengaturan metode bayar menjadi **laci utama**: yang dijelaskan API status bila perangkat tidak menyebut laci. Web tidak memakainya diam-diam; perangkat yang belum memilih diminta memilih dulu. Laci utama tidak bisa dinonaktifkan sebelum dipindah.
7. Kasir boleh memakai laci mana pun di outletnya. Satu laci tetap hanya punya satu sesi terbuka.

### API
| Endpoint | Perubahan |
|---|---|
| `POST /transactions`, bayar pesanan | Menerima `cash_wallet_id` |
| `GET /cash-sessions/outlet/:id/active` | Menerima `wallet_id`; balasan menyertakan daftar laci (`id`, nama, terbuka atau tidak, dibuka oleh), tanpa saldo |
| `POST /cash-sessions` | Sudah menerima `wallet_id` |
| `POST /wallets` | Aturan satu laci dihapus |

### Web
- Pilihan laci tampil di layar kasir, halaman Buka/Tutup Kasir, dan kas laci, **hanya** bila ada lebih dari satu laci.
- Pilihan diingat per perangkat dan per outlet. Bila laci yang diingat sudah nonaktif, diminta memilih lagi.
- Nama laci aktif selalu terlihat di layar kasir, supaya kasir tidak salah laci.
- Dashboard menampilkan jumlah laci yang buka; kartu kas mengikuti laci perangkat itu.

### Dampak
- **Aplikasi mobile** (ditahan) tidak mengirim `cash_wallet_id`, jadi tidak bisa berjualan di outlet yang menambah laci kedua sampai diperbarui. Outlet dengan satu laci tidak terpengaruh.
- Jalur jualan dan bayar adalah jalur uang utama; setiap aturan di atas wajib punya tes, termasuk perilaku satu laci yang tidak boleh berubah.

### Keputusan (2026-12-31)
1. Batas kas keluar harian tetap **per laci**: dua laci berarti dua jatah.
2. Laci tidak disebut padahal ada lebih dari satu: **ditolak**, bukan diam-diam memakai laci utama.
3. Satu orang **boleh** membuka dua laci sekaligus; warung kecil sering dipegang satu orang.

## 8. Tugas

### 3a
- [x] 1. Migrasi izin `wallet.*` dan seeder.
- [x] 2. API saldo dan riwayat, dengan pembatasan outlet.
- [x] 3. API catat uang dan pindah dana.
- [x] 4. API saldo awal dan penyesuaian.
- [x] 5. API kelola wallet dan tujuan metode bayar.
- [x] 6. Web: daftar, detail, form catat.
- [x] 7. Web: kelola wallet.
- [x] 8. Pemeriksaan akhir di browser.

Diuji 2026-12-31 di browser tanpa tampilan pada salinan database lokal: semua skenario 3a di bagian 9, akses manajer satu outlet, tanggal mundur, filter rentang, dan penolakan ubah jenis wallet. Migrasi dan seeder diuji pada database kosong. Belum diuji: ponsel asli.

### 3b
- [x] 9. Migrasi dan API kategori.
- [x] 10. API koreksi.
- [x] 11. API arus kas dan unduhan.
- [x] 12. Web: kategori, koreksi, laporan.

Kategori diuji 2026-12-31 di browser tanpa tampilan pada salinan database lokal: tambah, nama ganda ditolak, dipakai di form catat dan kas laci, nonaktif, kasir tidak bisa menambah. Koreksi dan arus kas diuji dengan cara yang sama: koreksi biasa dan pindah dana, unduhan Excel, lebar ponsel, kasir tertutup. Belum diuji: akun manajer di layar-layar ini, tema gelap, ponsel asli.

### 3c
- [x] 13. Rancangan rinci banyak laci.
- [x] 14. API: laci pada jualan dan bayar, status per laci.
- [x] 15. API: izinkan lebih dari satu laci.
- [x] 16. Web: pilih laci di kasir, Buka/Tutup Kasir, kas laci, dashboard.
- [x] 17. Uji di browser: dua laci berjalan bersamaan, dan satu laci tidak berubah.

Diuji 2026-12-31 di browser tanpa tampilan pada salinan database lokal:
- Outlet satu laci: tanpa pilihan laci, jualan seperti biasa.
- Dua perangkat berjualan bersamaan di dua laci; tunai, QRIS, dan bayar pesanan tercatat di sesi yang benar.
- Refund ke laci asal, ke laci lain, saat laci asal tutup (ditolak), dan ke laci outlet lain (ditolak).
- Batas kas keluar per laci, tutup satu laci tanpa mengganggu laci lain, laporan harian memuat kedua sesi.
- Outlet yang tidak mewajibkan buka kasir, laci dinonaktifkan, pindah outlet, akun manajer, lebar ponsel, tema gelap.

Belum diuji: ponsel asli, pesanan dari katalog pelanggan dengan dua laci.

## 9. Selesai bila (3a dan 3b)
| Skenario | Hasil |
|---|---|
| Rekening diisi saldo awal Rp1.000.000 | Saldo 1.000.000, laba tidak berubah |
| Bayar listrik Rp300.000 dari Rekening | Saldo 700.000 |
| Setor Rp200.000 dari laci terbuka ke Rekening | Rekening 900.000, kas seharusnya laci berkurang 200.000 |
| Saldo Rekening sebenarnya Rp895.000 | Tercatat penyesuaian keluar 5.000 |
| Keluarkan Rp1.000.000 dari saldo 895.000 | Tersimpan, saldo -105.000, ada peringatan |
| Catatan itu dikoreksi | Saldo kembali 895.000, total keluar periode tidak bertambah |
| Ketuk Simpan dua kali | Satu catatan |
| Kasir memanggil API saldo | Ditolak (403) |
| Manager outlet A membuka wallet outlet B | Ditolak (403) |

## 10. Pertanyaan terbuka
1. Apakah peran `admin` juga diberi `wallet.*`? Usulan: tidak, sesuai keputusan sekarang.
2. Apakah batas kas keluar harian berlaku bagi owner/manager saat mencatat dari menu Kas & Rekening? Usulan: tidak; batas itu untuk membatasi kasir.
3. Apakah outlet lama yang punya "Rekening" sendiri-sendiri perlu digabung menjadi satu rekening bersama? Usulan: tidak otomatis. Pemilik membuat rekening bersama, memindahkan saldo, lalu menonaktifkan yang lama.
4. Bagaimana belanja bahan baku dihitung di laba rugi? Tidak menghalangi Tahap 3 karena laporan laba rugi belum dibuat.

## 11. Perlu diperiksa sebelum mengerjakan
- Penghapusan outlet yang sudah punya catatan uang. `wallet_entries` menahan penghapusan outlet lewat foreign key; perlu dipastikan pesan yang tampil ke pengguna.
- Kinerja saldo. Saldo dijumlahkan dari semua catatan setiap kali dibaca. Cukup untuk awal; bila catatan sudah sangat banyak, perlu saldo ringkasan berkala.
