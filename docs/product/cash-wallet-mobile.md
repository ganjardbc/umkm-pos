# Tahap 2c: Mobile untuk Kas dan Wallet

Status: BELUM DIKERJAKAN. Tanggal: 2026-12-31.
Aturan bisnis: [cash-wallet-plan.md](cash-wallet-plan.md). Kontrak API: [cash-wallet-api.md](cash-wallet-api.md). Path di bawah relatif terhadap `apps/mobile/src`.

## 1. Hasil yang dituju
Perilaku, istilah, dan kategori sama dengan [web merchant](cash-wallet-web-merchant.md). Aplikasi versi lama diminta memperbarui, karena tidak cocok dengan API baru.

**Tidak termasuk (Tahap 3):** menu "Kas & Rekening", saldo wallet, tambah wallet, laporan arus kas, dan memilih laci.

## 2. Perubahan layar

| Layar | Sekarang | Menjadi |
|---|---|---|
| Tab "Shift" | Status, peserta, serah terima | Tab "Buka/Tutup", hanya status dan uang |
| Kasir | Terkunci bila bukan peserta | Terkunci hanya bila sesi diwajibkan dan laci belum dibuka |
| Kas Laci | Alasan lama | Kategori baru, termasuk setor ke Rekening dan ambil pribadi |
| Tutup kasir | Ringkasan | Ringkasan, ditambah "Setor / Ambil Uang" |
| Detail transaksi | Batalkan dengan alasan dan PIN | Ditambah "Uang dikembalikan dari" bila sudah dibayar |
| Home dan Dashboard | Jumlah kasir aktif, kartu Kas Laci | Status buka/tutup, kartu Kas Laci dari `/active` |

## 3. Tugas
Mulai setelah kontrak API disepakati. Uji akhir membutuhkan 2a selesai. Tidak bergantung pada kode 2b, tetapi istilah dan alurnya mengikuti 2b.

### [ ] M1. Modul dan layanan
- Pindahkan `modules/shift` ke `modules/cash-session`, juga route `app/(tabs)/shift.tsx` dan `app/shift/*`. Sesuaikan `TabsLayout`, `RootLayout`, `TabIcon`, dan path di skrip `check` pada `package.json`.
- Ganti izin menjadi `cash_session.*`, termasuk di `modules/cashier/services/rbac.ts`.
- Satu fungsi mengambil `/active`. Hapus `lastClosingCash`. Kas awal diisi dari `suggested_opening_cash`.
- **Selesai bila:** tidak ada lagi pemanggilan `/shifts`.

### [ ] M2. Gerbang kasir
- Bergantung pada M1. Ubah `ShiftGate.tsx` menjadi satu panggilan `/active`. Hapus keadaan "dipakai orang lain" dan pengambilan peserta.
- Pertahankan pemeriksaan ulang saat layar dibuka, tombol coba lagi, dan layar untuk pengguna tanpa izin membuka kasir.
- **Selesai bila:** kasir kedua bisa langsung berjualan di laci yang terbuka.

### [ ] M3. Keranjang dan pembayaran
- Bergantung pada M2. Hapus `shift_id` dari `helpers/cart.ts`, `cart-context.tsx`, `Cart.tsx`, dan `Payment.tsx`.
- Bila sesi ditutup dari perangkat lain, tampilkan pesan server dan **pertahankan isi keranjang**.
- **Selesai bila:** `cart.check.ts` memastikan permintaan tidak memuat `shift_id`, dan pengulangan memakai `client_ref` yang sama.

### [ ] M4. Layar Buka/Tutup Kasir
- Bergantung pada M1. Ubah layar utama, Riwayat, Detail, lembar buka, dan lembar tutup.
- Hapus `Participants.tsx` dan serah terima. Tampilkan pembuka dan penutup kasir.
- Tambahkan pesan "Sesi sebelumnya belum dihitung" di lembar buka kasir.
- **Selesai bila:** buka, tutup, dan riwayat berjalan tanpa data peserta.

### [ ] M5. Catat uang laci
- Bergantung pada M4. Ubah `CashDrawerPage.tsx` ke kategori baru, lalu tambah setor dan ambil uang setelah tutup.
- Kirim `client_ref` yang tetap sama saat permintaan yang gagal diulang.
- **Selesai bila:** hasilnya sama dengan W5 di web.

### [ ] M6. Transaksi dan refund
- Bergantung pada M1. Ubah `TransactionDetail.tsx`: hapus `shift_id` saat membayar dan tambah pilihan wallet refund.
- **Selesai bila:** pembayaran QRIS bisa dikembalikan tunai, dan pilihan itu tidak muncul untuk pesanan yang belum dibayar.

### [ ] M7. Bagian yang ikut terdampak
- `Landing.tsx`, `Dashboard.tsx`, laporan harian kasir, form dan detail outlet, `ShiftGuide.tsx`, serta helper dan berkas `check` terkait.
- **Selesai bila:** pencarian `shift` di `src` tidak menyisakan nama atau label lama.

### [ ] M8. Pemeriksaan akhir dan rilis
```bash
pnpm --filter @umkm-pos/mobile typecheck
pnpm --filter @umkm-pos/mobile check
```
CI mobile hanya berjalan di pull request. Bila branch digabung langsung ke `main`, kedua perintah ini harus dijalankan sendiri.

Uji di Android dan iOS:
- [ ] Outlet dengan buka kasir: buka, jual, catat kas, refund, tutup, setor, buka lagi.
- [ ] Outlet tanpa buka kasir: langsung jual.
- [ ] Laci ditutup dari web saat keranjang di mobile masih terisi.
- [ ] Koneksi putus saat membayar, lalu dicoba lagi: hanya satu transaksi tercatat.
- [ ] Kasir tidak melihat kas seharusnya, pemilik melihatnya.

Rilis:
1. Naikkan versi di `app.json` dan siapkan build baru.
2. Setelah API dirilis, naikkan `MOBILE_MIN_VERSION` ke versi itu.
3. Pastikan aplikasi versi lama menampilkan permintaan memperbarui.
