# Tahap 2b: Web Merchant untuk Kas dan Wallet

Status: DIKERJAKAN (W1 sampai W8 selesai). Tanggal: 2026-12-31.
Aturan bisnis: [cash-wallet-plan.md](cash-wallet-plan.md). Kontrak API: [cash-wallet-api.md](cash-wallet-api.md). Path di bawah relatif terhadap `apps/merchant/src`.

## 1. Hasil yang dituju
- Kasir berizin bisa langsung berjualan saat laci terbuka, tanpa ditambahkan sebagai peserta.
- Semua tampilan memakai istilah "Buka/Tutup Kasir", bukan "Shift".
- Refund bisa dikembalikan dari wallet lain.
- Uang laci bisa disetor atau diambil setelah tutup kasir.

**Tidak termasuk (Tahap 3):** menu "Kas & Rekening", saldo wallet, tambah wallet, laporan arus kas, dan memilih laci.

## 2. Perubahan layar

| Layar | Sekarang | Menjadi |
|---|---|---|
| Kasir | Terkunci bila bukan peserta | Terkunci hanya bila sesi diwajibkan dan laci belum dibuka |
| Hari Ini | Status, uang, peserta, serah terima | Status dan uang |
| Buka kasir | Kas awal terisi otomatis | Sama, ditambah pesan "Sesi sebelumnya belum dihitung" bila perlu |
| Setelah tutup | Ringkasan | Ringkasan, ditambah tombol "Setor / Ambil Uang" |
| Kas laci | Kas masuk/keluar dengan alasan | Kas masuk/keluar dengan kategori baru, termasuk setor ke Rekening |
| Batalkan transaksi | Alasan dan PIN | Ditambah pilihan "Uang dikembalikan dari" bila sudah dibayar |
| Menu profil | "Bertugas" / "Tidak Bertugas" | Dihapus. Status kasir tetap ada di sidebar |

Kas seharusnya tetap terkunci bagi pengguna tanpa izin `cash_session.view_expected`.

## 3. Tugas
Mulai setelah kontrak API disepakati. Uji akhir membutuhkan 2a selesai.

### [x] W1. Modul dan layanan
- Pindahkan `modules/shift` ke `modules/cash-session`. Sesuaikan route, konstanta, izin, menu, dan path di skrip `check` pada `package.json`.
- Ganti isi `services/api.ts` dengan endpoint baru. Hapus fungsi peserta, serah terima, metrik, setelan outlet, dan `getLastClosingCash`.
- **Selesai bila:** tidak ada lagi pemanggilan `/api/v1/shifts`.
- **Catatan:** build web merchant sempat gagal setelah W1 dan hijau lagi setelah W4. Sisa nama file `Shift*` sudah diganti di W7. Satu-satunya sisa adalah URL `/catalog/shift-status`, yang namanya dipertahankan API.

### [x] W2. State kasir
- Bergantung pada W1. Ganti `useShift` menjadi `useCashSession`, bersumber dari satu panggilan `/active`.
- Sisakan: sesi aktif, `cash_session_required`, kas akhir terakhir, `suggested_opening_cash` (untuk mengisi kas awal), `previous_uncounted`, dan satu nilai `canSell`.
- Bila status gagal dimuat, tampilkan "Coba Lagi". Jangan menganggap kasir terbuka.
- **Selesai bila:** state peserta, serah terima, dan metrik sudah tidak ada.

### [x] W3. Layar kasir
- Bergantung pada W2. Ubah `modules/cashier`: `pages/index.vue`, `Cart.vue`, `Product.vue`, `OpenShift.vue`, `ShiftBar.vue`, `helpers/cart.ts`, dan `helpers/cart.check.ts`.
- Hapus `shift_id` dari permintaan dan mode "dipakai orang lain".
- Bila sesi ditutup dari perangkat lain, tampilkan pesan server, muat ulang status, dan **pertahankan isi keranjang**.
- **Selesai bila:** kasir kedua bisa langsung berjualan di laci yang terbuka.

### [x] W4. Halaman Buka/Tutup Kasir
- Bergantung pada W2. Ubah halaman Hari Ini, Riwayat, Kas Laci, dan detail.
- Hapus `ParticipantManagement.vue`, `ShiftHandoff.vue`, `UserShift.vue`, `MetricsDisplay.vue`, dan bagian yang memakainya.
- Tampilkan `opened_by` dan `closed_by` sebagai pengganti penanggung jawab.
- Tambahkan pesan sesi belum dihitung di dialog buka kasir.
- **Selesai bila:** buka, tutup, bagikan ringkasan, dan riwayat berjalan tanpa data peserta.

### [x] W5. Catat uang laci
- **Catatan:** tombol "Setor / Ambil Uang" ada di ringkasan tutup kasir dan di halaman Buka/Tutup Kasir saat laci tutup.
- Bergantung pada W4. Ubah `CashEntryDialog.vue` dan `CashEntryList.vue` ke kategori baru.
- Tambah "Setor ke Rekening" dan "Ambil untuk Pribadi". Keduanya juga tersedia setelah tutup kasir.
- Kirim `client_ref` yang tetap sama saat permintaan yang gagal diulang.
- **Selesai bila:** ketuk dua kali hanya membuat satu catatan, dan setoran setelah tutup tidak menimbulkan selisih saat buka lagi.

### [x] W6. Transaksi dan refund
- Bergantung pada W1. Ubah halaman daftar dan detail transaksi serta `components/ShiftStatus.vue`.
- Tambah pilihan wallet refund dari `GET /wallets`, dengan wallet asal sebagai pilihan awal. Jangan tampilkan untuk pesanan yang belum dibayar.
- Bila laci tertutup, tampilkan pesan yang mengarahkan untuk membuka kasir.
- **Selesai bila:** pembayaran QRIS bisa dikembalikan tunai.

### [x] W7. Bagian yang ikut terdampak
- Dashboard (`DashboardHomeSection.vue`): kartu Kas Laci memakai `/active`. Tata letak tombol saat kartu disembunyikan tidak berubah.
- `layouts/default.vue`, `UiSidebarShiftStatus.vue`, laporan `ShiftDaily.vue`, form dan detail outlet, katalog pelanggan, notifikasi, serta teks landing.
- Hapus prop `statusTag` dari `UiSidebarProfile` di `packages/ui` bila admin tidak memakainya.
- **Selesai bila:** pencarian `shift` di `src` tidak menyisakan nama atau label lama.

### [x] W8. Pemeriksaan akhir
```bash
pnpm --filter @umkm-pos/merchant check
pnpm --filter @umkm-pos/merchant build
pnpm --filter @umkm-pos/ui typecheck
pnpm --filter @umkm-pos/admin build
```
Uji di browser, ukuran desktop dan ponsel, tema terang dan gelap:
- [x] Outlet dengan buka kasir: buka, jual, catat kas, refund, tutup, setor, buka lagi.
- [x] Outlet tanpa buka kasir: langsung jual, dan dashboard tetap rapi.
- [x] Dua kasir di laci yang sama, lalu satu menutup saat yang lain sedang mengisi keranjang.
- [x] Kasir tidak melihat kas seharusnya, pemilik melihatnya.
- [x] Pesanan dari katalog pelanggan bisa dibuat dan dibayar.

Diuji 2026-12-31 dengan browser tanpa tampilan pada salinan database lokal. Belum diuji: perangkat ponsel asli, tombol Bagikan, tutup otomatis, dan pengiriman ulang `client_ref` setelah koneksi putus.
