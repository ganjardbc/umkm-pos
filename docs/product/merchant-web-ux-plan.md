# Merchant Web: Perbaikan UX Mengikuti Mobile

**Status per 30 Desember 2026:** Fase 0–7 selesai diimplementasikan di branch `feat/revamp-web-merchant` (menunggu review/QA sebelum merge ke `main`).

## Tujuan

Kasir dan pemilik toko yang awam bisa memakai `apps/merchant` semudah `apps/mobile`. Yang ditiru adalah **alur, urutan informasi, dan kata-katanya**, bukan bentuk layar ponselnya.

## Prinsip

Diambil dari keputusan yang sudah dibuat di mobile:

1. Satu layar, satu tindakan utama. Tombolnya selalu terjangkau di bawah.
2. Tombol yang tidak bisa dipakai disembunyikan, atau diberi satu kalimat alasannya.
3. Kosong, gagal dimuat, dan terkunci adalah tiga tampilan berbeda.
4. Error menempel di field, dan tidak menggeser header atau tombol.
5. Pengaturan nyala/mati memakai toggle, diletakkan paling bawah di form.
6. Istilah teknis (slug, ID, kode sistem) tidak tampil ke pengguna.

**Tetap khas web, jangan dihilangkan:** sidebar, keranjang di samping produk pada layar lebar, keypad angka di pembayaran, tabel untuk laporan dan riwayat, breadcrumb.

## Fase

Ukuran: S kecil, M sedang, L besar. Tiap fase bisa dirilis sendiri. Path relatif ke `apps/merchant/src/modules/`.

### Fase 0: Bug yang menghalangi jualan (S)

Kerjakan dulu, terpisah dari perubahan tampilan.

| # | Masalah | Perbaikan | File |
|---|---|---|---|
| 0.1 | Outlet yang belum pernah punya shift: API membalas 404, layar Kasir menampilkan "Data kasir gagal dimuat". **Merchant baru tidak bisa membuka kasir dari menu Kasir** | Anggap 404 sebagai "belum ada shift" | `cashier/pages/index.vue` |
| 0.2 | Di outlet yang mematikan buka/tutup kasir dan belum pernah punya shift, `outlet_id` keranjang kosong, jadi tombol bayar mati. Id itu diambil dari shift. Sekarang tertutup oleh 0.1, muncul setelah 0.1 diperbaiki | Ambil dari outlet aktif | `cashier/pages/index.vue` |
| 0.3 | Checkout tidak mengirim `client_ref`. Kalau jawaban server hilang lalu kasir menekan bayar lagi, transaksi bisa **tercatat dua kali** | Satu UUID per checkout, kirim ulang payload yang sama sampai hasilnya jelas (pola `cart-context.tsx` di mobile) | `cashier/components/Cart.vue` |
| 0.4 | Isi keranjang hilang saat halaman dimuat ulang | Simpan di localStorage per user dan outlet, termasuk checkout yang belum jelas hasilnya | `cashier/stores/` |
| 0.5 | Tanda Offline hilang saat pesanan "Bayar Nanti" dilunasi. Dari daftar transaksi, toggle "Pesanan Offline?" selalu mulai mati; dari detail, nilainya tidak ikut dikirim. API lalu menimpanya jadi Online | Isi toggle dari nilai transaksi yang dibayar, dan kirim nilainya dari kedua layar | `transaction/pages/index.vue`, `transaction/pages/detail.vue` |

**Selesai kalau:** akun yang baru daftar bisa membuka kasir dan menjual dari menu Kasir; memutus jaringan saat bayar lalu mencoba lagi menghasilkan satu transaksi.

### Fase 1: Kasir dan pembayaran (L)

1. **Layar terkunci (S).** Samakan dengan mobile:
   - belum dibuka: "Belum bisa berjualan", kas akhir terakhir, tombol Buka Kasir;
   - dipegang orang lain: nama penanggung jawab, jam dibuka, petunjuk minta ditambahkan, tombol Muat Ulang. Sekarang produk tetap tampil dan ketukan ditolak dengan pesan "Kasir Belum Dibuka", padahal kasirnya sudah buka;
   - tanpa izin: "Hubungi pemilik outlet".
2. **Kartu produk (S).** Jumlah di keranjang tampil di kartu; produk yang habis atau stoknya sudah masuk keranjang semua diredupkan; foto lebih pendek supaya lebih banyak produk terlihat.
3. **Keranjang (M).** Kolom catatan muncul setelah menekan "Tambah catatan", bukan selalu terbuka. "Buat Pesanan" jadi **"Bayar Nanti"**, sejajar dengan "Lanjut Bayar". Keranjang kosong memakai `UiEmptyState`.
4. **Pembayaran (M).** Total paling atas dan paling besar. Metode bayar jadi ubin berikon. "Uang Pas" paling menonjol, ada Reset. Banner hijau "Kembalian" berubah kuning "Kurang Bayar" beserta nominalnya; sekarang tombol bayar hanya mati tanpa penjelasan. Pelanggan dan diskon turun ke bawah sebagai opsional. **Toggle "Pesanan Offline?" tetap ada.** Dipakai juga di detail transaksi.
5. **Tambah item ke pesanan (S).** Banner yang menyebut pesanan tujuan, dengan tombol Batalkan.

**Selesai kalau:** transaksi tunai uang pas selesai dalam empat ketukan: produk, Lanjut Bayar, Uang Pas, Bayar.

### Fase 2: Shift dan Kas Laci (M)

1. **Belum ada shift (M).** Kartu Shift Terakhir (kasir, kas akhir, transaksi, rincian kas, selisih). Outlet yang belum pernah punya shift melihat panduan tiga langkah. Gagal dimuat dibedakan dari kosong.
2. **Shift berjalan (S).** Fokus ke operasional: status, kasir bertugas, serah terima, tutup kasir. Peringatan kalau sudah buka 12 jam atau lebih.
3. **Kas Laci (M).** Pisahkan kartu uang dan catatan kas ke halaman sendiri; layar Shift cukup memberi pintasan.
4. **Ringkasan tutup kasir (S).** Banner selisih (Pas, Lebih, Kurang) lebih dulu, baru Kas Seharusnya dan Kas Akhir dalam dua kolom sama lebar, lalu rinciannya.

Aturan hitung buta tetap: tanpa izin `shift.view_expected`, kas seharusnya tidak tampil sebelum kasir ditutup.

**Selesai kalau:** kasir pagi bisa mencocokkan uang di laci dengan shift kemarin tanpa membuka Riwayat.

### Fase 3: Home (M)

Sekarang Home hanya logo, slogan berbahasa Inggris, dan Langkah Awal yang tidak pernah hilang.

1. Sapaan, outlet aktif, dan kartu penjualan hari ini dengan jumlah transaksi dan stok menipis (`dashboard.read`).
2. Kartu Kas Laci: kuning saat kasir belum dibuka, putih beraksen teal saat buka, tidak tampil kalau outlet mematikan buka/tutup kasir.
3. Aksi cepat: Kasir, Tambah Produk.
4. Langkah Awal dengan centang per langkah, hilang setelah semua selesai.

Kisi menu seperti di mobile tidak dibuat, karena sidebar sudah menjalankan fungsinya.

**Selesai kalau:** pemilik toko tahu penjualan hari ini dan status kasir tanpa membuka halaman lain.

### Fase 4: Transaksi (M)

1. **Kartu daftar (M).** Seluruh kartu bisa ditekan. Isi: kode, pelanggan atau kasir, satu tag status, satu baris waktu · jumlah item · metode bayar, tag Offline/Online, total. "Pending" jadi "Belum dibayar", "CC" jadi "QR Menu". Nomor urut `#1` diganti kode transaksi.
2. **Aksi (S).** Hanya yang bisa dilakukan sekarang, dengan label ("Proses", "Bayar", "Cetak"), bukan ikon mati. "Selesai" meminta konfirmasi.
3. **Filter (M).** Tab Aktif dan Dibatalkan. Filter tanggal, metode bayar, sumber, dan meja, dengan chip yang bisa dihapus satu per satu.
4. **Detail (M).** Langkah status pesanan, ID perangkat dan ID lengkap disembunyikan, tombol utama Bayar atau Cetak, pembatalan dipisah di bawah.

**Selesai kalau:** kasir menemukan pesanan yang belum dibayar dan membayarnya tanpa membuka panduan.

### Fase 5: Form (M)

1. **Komponen `UiSwitchCard` (S)** di `packages/ui`: judul, keterangan, `ToggleSwitch` PrimeVue.
2. **Ganti 10 checkbox (S):**

   | Form | Toggle |
   |---|---|
   | Outlet | Outlet aktif, Wajibkan buka/tutup kasir; keduanya paling bawah |
   | Produk | Aktif dijual |
   | Kategori: tambah, ubah | Aktif |
   | Pengguna: tambah, ubah | Pengguna aktif |
   | Meja | Aktif |
   | Opsi produk | Wajib dipilih, Pilih banyak |

   Tetap checkbox: pilihan varian di kasir, persetujuan nonaktifkan akun, filter "ada selisih".
3. **Error (S).** Satu gaya lewat prop `error` di `UiFormGroup`: border merah, ikon, pesan kecil di bawah input.
4. **Stok 0 (S).** Produk baru dengan stok 0 memunculkan peringatan bahwa produk akan tampil "Habis".
5. **Tombol simpan (S).** Menempel di bawah pada semua form. Produk dan Outlet sudah begitu.

### Fase 6: Daftar akun (M)

1. Layout penuh: header dengan progres 1/3, isi yang bergulir, tombol menempel di bawah.
2. Kolom Slug Merchant dan Slug Outlet dihapus dari layar; nilainya tetap dibuat otomatis.
3. Nama toko yang sudah dipakai kembali ke langkah 2 dengan pesan "Ubah sedikit namanya". Email yang sudah terdaftar diberi pesan berbahasa Indonesia.

### Fase 7: Daftar data, detail, dan istilah (M)

1. **Produk, Kategori, Outlet, Pengguna.** Kartu bisa ditekan ke detail; nomor urut dan "Dibuat Pada" dihapus dari kartu; ikon tanpa nama diberi label atau dipindah ke detail. Modal hanya tampil untuk `product.update`.
2. **Stok.** Tab Inventori (dengan filter stok menipis) di samping Riwayat; sekarang web hanya punya riwayat. Angka stok menipis di Home membuka filter ini.
3. **Tetapkan outlet dan role.** Satu dialog dengan dua pilihan, menggantikan tiga langkah.
4. **Detail.** Slug disembunyikan di merchant, outlet, produk, dan dialog role.
5. **Akun.** "Pengaturan Situs" disembunyikan karena nilainya tidak tersimpan di server.
6. **Istilah.** Samakan dengan mobile, mis. "Customer QR" jadi "QR Outlet".
7. **Hasil pencarian kosong.** "Tidak ditemukan, ubah pencarian" dibedakan dari "Belum ada data".

## Urutan

```
0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7
```

- Fase 0 wajib pertama.
- Fase 3 memakai status shift dari fase 2, jadi sesudahnya.
- Fase 5 dan 6 tidak bergantung pada yang lain dan bisa dimajukan. Fase 6 memakai gaya error dari 5.3.

## Keputusan yang dibutuhkan

| # | Pertanyaan | Usulan |
|---|---|---|
| 1 | "Pesanan Offline?" | **Diputuskan: tetap dipakai.** Mobile sudah menyusul, lihat bawah |
| 2 | Kas Laci masuk sidebar atau cukup dari Shift dan Home? | Cukup dari Shift dan Home |
| 3 | "Merchant" diganti "Toko"? | Kalau ya, ganti di web dan mobile sekaligus, setelah fase 7 |

## Susulan di mobile: Pesanan Offline (selesai di kode)

Kebalikan arah rencana ini: web sudah punya, mobile belum. Dulu mobile selalu mengirim `is_offline: false`, jadi penjualan lamanya tercatat Online.

- Toggle "Pesanan Offline" ada di layar bayar, bawaan nyala seperti web. "Bayar Nanti" juga tercatat Offline.
- Saat melunasi dari detail, toggle mulai dari nilai pesanannya, jadi pesanan QR Menu tetap Online.
- Tanda Offline tampil di kartu, detail, dan struk (layar, cetak, bagikan).

## Aturan kerja

- Satu branch dan satu PR per fase. Merge ke `main` langsung men-deploy web ke produksi.
- Komponen yang netral masuk `packages/ui`; admin ikut memakainya, jadi build admin wajib lolos.
- Logika non-trivial (keranjang, checkout ulang, ringkasan kas) mengikuti helper mobile di `cashier/helpers/cart.ts` dan `shift/helpers/summary.ts`. Merchant belum punya test runner, jadi sertakan pemeriksaan kecil berbasis assert.
- Cek tiap layar pada lebar 375, 768, dan 1440 px, mode terang dan gelap. Pada lebar 1024 px ke bawah, keranjang menutup seluruh layar.
- Verifikasi: `pnpm --filter @umkm-pos/merchant build`, ditambah build admin kalau `packages/ui` berubah.

## Di luar rencana ini

Lupa kata sandi (butuh endpoint), nama penutup kasir dan penjualan per metode bayar di ringkasan shift (butuh API), katalog pelanggan, aplikasi admin, dan perbaikan celah `GET /rbac/users/:userId/roles`.

## Dasar temuan

Kode mobile dan merchant dibandingkan per layar. Di merchant lokal dibuka: Home, Dashboard, Kasir, keranjang, Transaksi, Produk, Outlet. Temuan 0.1 dibuktikan di browser dengan mensimulasikan balasan 404. Temuan 0.2 sampai 0.5 dibaca dari kode. Pembayaran, tutup kasir, daftar akun, dan form dinilai dari kode saja.
