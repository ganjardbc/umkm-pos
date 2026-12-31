# Tahap 4: Pembelian ke supplier (API dan web merchant)

Status: 4a selesai, 4b selesai (tugas 9–11), 4c selesai (tugas 12), belum dirilis. Tanggal: 2026-12-31.
Induk: [cash-wallet-plan.md](cash-wallet-plan.md). Mobile tidak termasuk.

## 1. Tujuan
Saat ini barang masuk dicatat dua kali di tempat berbeda: stok lewat penyesuaian stok, uang lewat Kas & Rekening. Keduanya tidak terhubung, harga modal tidak ikut berubah, dan utang ke supplier tidak tercatat.

Setelah Tahap 4, owner dan manager bisa:

- mencatat barang masuk sekali, lalu stok, uang, dan harga modal ikut berubah;
- membayar lunas, sebagian, atau nanti (tempo);
- melihat utang ke tiap supplier dan mana yang lewat jatuh tempo;
- membatalkan pembelian yang salah catat.

## 2. Keadaan sekarang
Diperiksa dari kode pada tanggal di atas.

| Hal | Keadaan | Akibat untuk rancangan |
|---|---|---|
| Harga modal | Satu angka per produk (`products.cost`), dipakai semua outlet | Pembelian di satu outlet mengubah harga modal di semua outlet |
| Modal saat terjual | Disalin ke `transaction_items.cost_snapshot` ketika pesanan dibuat | Laba penjualan lama aman saat harga modal berubah |
| Stok | Bilangan bulat per outlet (`outlet_product_inventory`) | Pembelian dicatat dalam satuan jual, bukan dus atau kg |
| Penyesuaian stok dan opname | Membaca stok lalu menulis angka akhirnya, tanpa mengunci baris | Penjualan atau pembelian pada saat yang sama bisa tertimpa. **Sudah diperbaiki di tugas 1**, bersama penjualan bersamaan yang bisa membuat stok minus |
| Uang belanja | Kategori `belanja_stok`, tidak langsung menjadi biaya | Dipakai apa adanya untuk pembayaran pembelian |
| Supplier dan pembelian | Belum ada tabel, API, atau layar | Dibuat baru |

## 3. Keputusan rancangan
1. **Satu pembelian berarti barang sudah diterima.** Tidak ada pesanan pembelian, draf, atau penerimaan bertahap. Barang yang datang dua kali dicatat sebagai dua pembelian.
2. **Pembelian bukan catatan uang.** Uang hanya keluar lewat `wallet_entries` seperti pengeluaran lain. Pembelian tempo tidak mengubah saldo sampai dibayar.
3. **Utang dihitung, tidak disimpan:** total pembelian dikurangi pembayaran yang belum dikoreksi. Jadi angkanya tidak bisa berbeda dari catatan uang.
4. **Harga diisi per baris sebagai jumlah yang dibayar**, bukan harga satuan. Contoh: 2 dus isi 24 seharga Rp120.000 diisi `48` dan `120.000`; aplikasi menampilkan modal Rp2.500 per buah. Diskon ikut tertampung tanpa kolom tambahan.
5. **Supplier boleh kosong untuk pembelian lunas**, misalnya belanja di pasar. Pembelian yang belum lunas wajib punya supplier.

## 4. Data
```
suppliers
  id, merchant_id, name, phone, note, is_active

purchases
  id, merchant_id, outlet_id, supplier_id (boleh kosong)
  purchased_on, due_on (boleh kosong), invoice_no, note
  total
  client_ref
  cancelled_at, cancelled_by, cancel_reason

purchase_items
  id, purchase_id, product_id, product_name_snapshot
  qty, subtotal
  stock_before, cost_before, cost_after

purchase_payments
  purchase_id, wallet_entry_id (unik)
```

- Semua tabel baru, jadi migrasi tidak mengubah atau menghapus data lama.
- `purchase_payments` hanya menghubungkan. Nominal, wallet, dan tanggal tetap di `wallet_entries`, sehingga catatan uang tidak perlu diubah saat dihubungkan.
- `client_ref` wajib dan unik per merchant, supaya ketukan ganda tidak menambah stok dua kali.
- Pergerakan stok memakai `inventory_movements` dengan alasan `purchase` dan `purchase_cancel`, serta `ref_id` ke pembelian.
- `product_id` dikosongkan bila produknya dihapus; namanya tetap ada di baris pembelian.

## 5. Aturan

### Mencatat pembelian
Dalam satu transaksi database:
1. buat pembelian dan barisnya;
2. tambah stok outlet dengan penambahan (`increment`), bukan menulis angka akhir. Bila produk belum punya stok di outlet itu, barisnya dibuat;
3. hitung harga modal baru;
4. bila langsung dibayar, buat catatan `belanja_stok` dan hubungkan.

Bila salah satu gagal, semuanya batal. Baris wallet dikunci lebih dulu, lalu produk dan stok berurutan menurut `product_id`. Penjualan, pembatalan, penyesuaian, dan opname memakai urutan yang sama (`lockProducts`), supaya tidak saling mengunci.

### Harga modal
Memakai **rata-rata tertimbang**.

> modal baru = (stok lama × modal lama + jumlah yang dibayar) ÷ (stok lama + jumlah beli)

- Stok lama adalah jumlah stok produk di **semua** outlet, karena harga modalnya satu untuk semua.
- Bila stok lama nol atau modal lama belum diisi (0), modal baru adalah harga beli.
- Contoh: stok 10 dengan modal Rp5.000, beli 30 seharga Rp180.000. Modal baru = (50.000 + 180.000) ÷ 40 = **Rp5.750**.
- Form menampilkan perubahan modal sebelum disimpan, supaya salah ketik harga cepat terlihat.

### Membayar
- Bisa saat pembelian dicatat atau kemudian, berkali-kali, dari wallet mana pun yang boleh dipakai pengguna.
- Pembayaran tidak boleh melebihi sisa utang. Baris pembelian dikunci agar dua pembayaran bersamaan tidak melewati sisa.
- Saldo minus boleh, dengan peringatan, seperti Tahap 3.
- Pembayaran dari laci mengikuti aturan laci yang ada: masuk ke sesi yang sedang terbuka dan mengurangi kas seharusnya.
- Pembayaran dari laci ikut mengurangi jatah kas keluar harian laci itu, tetapi tidak ditolak karena batas. Ini sama dengan pencatatan dari Kas & Rekening sekarang.
- Pembayaran yang salah dikoreksi dengan tombol **Koreksi** yang sudah ada. Sisa utang otomatis naik lagi.

### Status
| Status | Syarat |
|---|---|
| Lunas | Sisa utang nol |
| Dibayar sebagian | Sudah ada pembayaran, masih ada sisa |
| Belum dibayar | Belum ada pembayaran |
| Lewat jatuh tempo | Masih ada sisa dan `due_on` sebelum hari ini (WIB) |
| Dibatalkan | `cancelled_at` terisi |

### Mengubah
- Yang bisa diubah: supplier, nomor nota, catatan, jatuh tempo, dan jumlah yang dibayar per barang. Jumlah barang dan tanggal tidak bisa; batalkan lalu catat ulang.
- Harga modal dihitung ulang dari `stock_before` dan `cost_before`, hanya bila modal produk masih sama dengan `cost_after`. Bila sudah berubah, modal dibiarkan dan pengguna diberi tahu.
- Penjualan yang sudah terjadi tetap memakai modal saat dijual.
- Total baru tidak boleh di bawah yang sudah dibayar. Pembelian yang masih berutang tetap harus punya supplier.
- Riwayat perubahan tidak disimpan; hanya siapa dan kapan terakhir mengubah.

### Membatalkan
- Semua pembayaran dikoreksi dengan aturan koreksi Tahap 3, termasuk catatan penyeimbang bila saldo sudah dihitung.
- Stok dikurangi sebanyak yang dibeli. Bila stok sekarang tidak cukup karena sudah terjual, pembatalan **ditolak** dan layar menyebut produknya.
- Harga modal dikembalikan ke `cost_before` hanya bila nilainya masih sama dengan `cost_after`. Bila sudah berubah oleh pembelian lain atau diubah manual, nilainya dibiarkan dan pengguna diberi tahu untuk memeriksanya.
- Pembelian yang dibatalkan tetap terlihat di daftar.
- Pembelian tanpa supplier yang pembayarannya dikoreksi menjadi utang tanpa supplier. Utang itu tetap dihitung dalam total, pada baris tanpa nama supplier.

### Mencegah pencatatan ganda
Kasir tetap bisa mencatat "Belanja stok" dari laci, tanpa mengubah stok. Bila manajer lalu mencatat pembelian yang sama sebagai lunas, uangnya keluar dua kali.

- **4a:** form pembelian menampilkan peringatan bila ada catatan `belanja_stok` yang belum terhubung di outlet itu pada tanggal yang sama.
- **4b:** catatan itu bisa dipilih sebagai pembayaran, tanpa membuat catatan uang baru. Bisa saat pembelian dicatat (catatan pada tanggal yang sama), atau dari rincian pembelian yang masih berutang (catatan sejak tanggal pembelian).
  - Satu catatan hanya untuk satu pembelian dan dihitung utuh. Catatan yang lebih besar dari sisa utang ditolak.
  - Cukup izin `purchase.create`, karena tidak ada uang yang bergerak. Catatan dari rekening bersama hanya bisa dihubungkan oleh owner, kecuali catatan itu dibuat atas nama outletnya.
  - Hubungan tidak bisa dilepas. Bila salah pilih, koreksi catatannya lalu catat ulang.
  - Membatalkan pembelian juga mengoreksi catatan yang dihubungkan.

Penyesuaian stok dengan alasan "restock" tetap ada, misalnya untuk barang titipan atau hadiah. Layarnya diberi petunjuk agar barang yang dibeli dicatat lewat Pembelian.

## 6. Izin
| Izin | Untuk | Peran |
|---|---|---|
| `purchase.read` | Melihat pembelian, supplier, dan utang | Owner, manager |
| `purchase.create` | Mencatat pembelian dan supplier | Owner, manager |
| `purchase.manage` | Membatalkan dan mengubah pembelian | Owner, manager |

- Membayar juga membutuhkan `wallet.create`, sama seperti mencatat pengeluaran.
- Membatalkan pembelian yang sudah dibayar juga membutuhkan `wallet.manage` di wallet asalnya. Jadi manajer tidak bisa membatalkan pembelian yang dibayar dari rekening bersama.
- Kasir tidak diberi akses, karena layar ini memperlihatkan harga modal.
- Pembatasan outlet mengikuti Tahap 3: manajer satu outlet tidak melihat pembelian outlet lain dan tidak bisa membayar dari rekening bersama. Utang supplier yang dilihat manajer hanya dari outletnya.
- Setelah migrasi izin, pengguna harus login ulang.

## 7. API
| Endpoint | Guna |
|---|---|
| `GET, POST /suppliers`, `PATCH /suppliers/:id` | Kelola supplier. Dinonaktifkan, tidak dihapus |
| `GET /purchases` | Daftar: outlet, supplier, status, rentang tanggal |
| `GET /purchases/:id` | Rincian barang dan pembayaran |
| `POST /purchases` | Catat pembelian, dengan pembayaran opsional |
| `POST /purchases/:id/payments` | Bayar utang |
| `POST /purchases/:id/cancel` | Batalkan |
| `GET /suppliers/payables` | Sisa utang per supplier |

Semua endpoint baru, jadi web dan mobile yang ada tidak terpengaruh. Aturan umum tetap berlaku: `merchant_id` dari JWT, `client_ref` saat mencatat uang, dan kepemilikan outlet, wallet, produk, serta supplier diperiksa.

## 8. Web
Menu baru **Inventori → Pembelian**.

- **Daftar:** tab Semua dan Belum Lunas, total utang di atas, tanda merah untuk yang lewat jatuh tempo.
- **Catat Pembelian:** supplier, tanggal, barang (cari produk, jumlah, jumlah yang dibayar), lalu pilihan Lunas, Sebagian, atau Tempo. Modal lama dan baru tampil di tiap baris.
- **Rincian:** barang, pembayaran, tombol Bayar dan Batalkan.
- **Supplier:** daftar, sisa utang, tambah, ubah, nonaktifkan.
- **Pengingat di dashboard:** supplier yang utangnya lewat jatuh tempo atau jatuh tempo dalam 7 hari, di outlet aktif. Kartu tidak muncul bila tidak ada. Pengingat hanya di layar, tidak ada notifikasi.
- **Riwayat Harga Beli** di rincian produk: 10 pembelian terakhir dengan harga per buah dan selisihnya dari pembelian sebelumnya. Mencakup semua outlet yang boleh dilihat pengguna, karena harga modal berlaku untuk semua outlet.
- **Laporan → Laporan Pembelian:** total per supplier dan per barang untuk outlet aktif, berdasarkan tanggal pembelian. Yang sudah dibayar dan sisa utang dihitung sampai sekarang, bukan hanya pembayaran di periode itu; uang keluar per periode ada di Arus Kas. Unduhan Excel berisi satu baris per barang.
- Pembelian yang dibatalkan tidak masuk riwayat harga dan laporan.
- Riwayat stok menampilkan "Pembelian" dan "Pembelian dibatalkan", bukan kode alasannya.

## 9. Pembagian pekerjaan
| Bagian | Isi | Alasan urutan |
|---|---|---|
| **4a** | Supplier, pembelian barang dagangan, tempo, bayar utang, pembatalan | Sudah berguna sendiri |
| **4b** | Menghubungkan catatan kas yang sudah ada, mengubah pembelian, belanja bahan baku | Bergantung pada pemakaian 4a dan keputusan 2 di bagian 10 |
| **4c** | Pengingat jatuh tempo di dashboard, riwayat harga beli, laporan pembelian | Butuh data dari 4a |

**Tidak dikerjakan:** pesanan pembelian, penerimaan bertahap, retur sebagian ke supplier, konversi satuan otomatis, ongkos kirim yang dibagi ke modal, pajak, stok bahan baku dan resep. Ongkos kirim dicatat sebagai pengeluaran operasional. Untuk retur sebagian, stok dikurangi lewat penyesuaian; uang yang kembali belum punya kategori yang tepat.

## 10. Keputusan (2026-12-31)
1. **Harga modal** memakai rata-rata tertimbang, bukan harga beli terakhir.
2. **Belanja bahan baku** (menjawab pertanyaan 4 di dokumen induk): kategori baru `belanja_bahan` yang langsung dihitung sebagai biaya saat dibayar, terpisah dari `belanja_stok`. Dikerjakan di 4b. Risikonya: kafe yang juga mengisi harga modal menu akan terhitung dua kali, sehingga laporan laba rugi nanti harus memilih salah satu.
   - Bahan baku tidak dicatat lewat Pembelian, jadi tidak menambah stok dan belum bisa tempo. Catat saat dibayar, dari laci atau Kas & Rekening.
   - Catatan lama dengan kategori `belanja_stok` tidak diubah otomatis, karena sistem tidak tahu mana yang bahan baku.
3. **Pembatalan saat barang sudah terjual** ditolak.
4. **Peran `admin`** tidak diberi `purchase.*`, sama seperti `wallet.*`.

## 11. Tugas

### 4a
- [x] 1. API: penyesuaian stok, opname, dan penjualan bersamaan tidak lagi merusak stok.
- [x] 2. Migrasi tabel, izin `purchase.*`, dan seeder.
- [x] 3. API supplier dan sisa utang.
- [x] 4. API catat, daftar, dan rincian pembelian: stok, harga modal, dan pembayaran.
- [x] 5. API bayar utang dan pembatalan.
- [x] 6. Web: supplier dan daftar pembelian.
- [x] 7. Web: catat pembelian, rincian, bayar, batalkan.
- [x] 8. Pemeriksaan akhir di browser.

### 4b
- [x] 9. Hubungkan catatan `belanja_stok` yang sudah ada.
- [x] 10. Ubah data pembelian (supplier, nomor nota, jatuh tempo, harga).
- [x] 11. Belanja bahan baku.

### 4c
- [x] 12. Pengingat jatuh tempo, riwayat harga beli, laporan pembelian.

## 12. Selesai bila (4a)
| Skenario | Hasil |
|---|---|
| Stok 10 modal Rp5.000, beli 30 seharga Rp180.000, lunas dari Rekening | Stok 40, modal Rp5.750, Rekening berkurang 180.000 |
| Pembelian yang sama, tempo | Stok dan modal sama, saldo tidak berubah, utang 180.000 |
| Bayar Rp100.000 dari laci yang terbuka | Utang 80.000, kas seharusnya laci berkurang 100.000 |
| Bayar Rp90.000 saat sisa Rp80.000 | Ditolak |
| Dua pembayaran Rp80.000 bersamaan | Satu berhasil |
| Koreksi pembayaran Rp100.000 | Utang naik 100.000, saldo kembali |
| Ketuk Simpan dua kali | Satu pembelian, stok bertambah sekali |
| Penjualan 1 buah tepat saat pembelian disimpan | Stok akhir memuat keduanya |
| Batalkan sebelum ada yang terjual | Stok, modal, dan saldo kembali seperti semula |
| Batalkan saat stok tidak cukup | Ditolak, tidak ada yang berubah |
| Pembelian di outlet A, stok outlet B | Stok B tetap, modal produk berubah untuk keduanya |
| Kasir memanggil API pembelian | Ditolak (403) |
| Manajer outlet A membuka pembelian outlet B | Ditolak (403) |
