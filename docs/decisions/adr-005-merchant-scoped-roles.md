# ADR-005: Role per Merchant

**Status:** Proposed (belum diimplementasikan)
**Tanggal:** 2026-12-26

---

## Konteks

Tabel `roles` tidak punya `merchant_id` dan `name` unik secara global. Semua merchant berbagi role yang sama, sehingga mengubah izin kasir untuk satu merchant mengubahnya untuk semua. Saat ini hanya platform admin yang bisa mengelola role (`/admin/roles`).

Kebutuhan tiap merchant berbeda. Contoh: di satu kafe, kasir senior boleh membatalkan transaksi; di toko lain tidak.

## Keputusan

Setiap merchant boleh membuat role sendiri dengan nama dan kombinasi izin sesuai kebutuhannya. Fitur ini berlaku untuk semua merchant, tidak dibatasi paket.

- **Role sistem** (`roles.merchant_id IS NULL`): owner, admin, manager, cashier, viewer. Merchant tidak bisa mengubah atau menghapusnya.
- **Role merchant** (`roles.merchant_id` terisi): hanya terlihat dan bisa dipakai oleh merchant tersebut.
- **Permission** tetap global, karena setiap kode terikat ke kode program. Merchant hanya menyusun kombinasinya.
- Penugasan role tetap **per outlet** lewat `user_roles`.

### Aturan

| # | Aturan |
|---|---|
| 1 | Mengelola role membutuhkan `role.create`, `role.update`, atau `role.delete`. |
| 2 | User tidak bisa memberikan izin yang tidak ia miliki. Berlaku saat **mengubah izin role** dan saat **menugaskan role** ke user. |
| 3 | Karena perubahan role berlaku di semua outlet, pelaku harus owner, atau memiliki izin terkait di semua outlet tempat role itu dipakai (dan minimal di satu outlet). |
| 4 | Izin yang boleh dipilih merchant dibatasi pada izin milik role owner sistem. Izin platform tidak muncul di pilihan. |
| 5 | Role `admin` sistem tidak bisa ditugaskan oleh merchant. Penolakan dilakukan di server, bukan hanya disembunyikan di UI. |
| 6 | Hanya owner yang bisa menugaskan atau mencabut role owner. Owner terakhir di sebuah merchant tidak bisa dicabut. |
| 7 | Role yang masih dipakai user tidak bisa dihapus. Ini perlu pengecekan eksplisit, karena `user_roles` saat ini ikut terhapus (`onDelete: Cascade`). |
| 8 | Nama `owner` dan `admin` tidak bisa dipakai untuk role merchant (tanpa membedakan huruf besar/kecil). |

## Perubahan data

```sql
ALTER TABLE roles
  ADD COLUMN merchant_id CHAR(36) NULL,
  ADD COLUMN source_role_id CHAR(36) NULL,
  DROP INDEX name,
  ADD UNIQUE KEY uq_roles_merchant_name (merchant_id, name),
  ADD UNIQUE KEY uq_roles_merchant_source (merchant_id, source_role_id),
  ADD CONSTRAINT fk_roles_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_roles_source FOREIGN KEY (source_role_id) REFERENCES roles(id) ON DELETE SET NULL;
```

Konvensi penamaan mengikuti ADR-002. Role yang sudah ada otomatis menjadi role sistem (`merchant_id` NULL), jadi `user_roles` tidak perlu dipindahkan.

MySQL tidak menganggap dua `NULL` sama, sehingga unique key di atas tidak menjaga keunikan nama role sistem. Penjagaannya ada di service dan seed.

### Mengubah role sistem (salin lalu ubah)

Saat merchant ingin mengubah, misalnya, `cashier`:

1. Buat salinan dengan `merchant_id` merchant tersebut dan `source_role_id` mengarah ke role sistem.
2. Dalam transaksi database yang sama, pindahkan `user_roles` milik merchant itu ke salinan.
3. Di daftar role merchant, role sistem yang sudah disalin disembunyikan.

Salinan tidak otomatis mendapat izin baru yang ditambahkan ke role sistem. Setiap migrasi yang menambah izin ke role sistem harus menambahkannya juga ke role dengan `source_role_id` yang sama (contoh kasus: penambahan `stock.read` untuk kasir).

### Backfill izin owner

Seed owner saat ini punya `role.read` dan `role.assign`, tetapi belum punya `role.create`, `role.update`, dan `role.delete`. Tambahkan di seed **dan** lewat SQL untuk database yang sudah berjalan.

## Perubahan API

**Scoping (`rbac/rbac.service.ts`, `rbac/rbac.controller.ts`)**

- `findAllRoles`, `findOneRole`, dan cek nama duplikat: batasi ke `merchant_id IS NULL OR merchant_id = <dari JWT>`. Gabungkan dengan filter `search` memakai `AND`, karena `search` sudah memakai `OR`.
- `assignRoleToUser`: tolak `role_id` milik merchant lain, serta terapkan aturan 2, 5, dan 6.
- `getUserRoles`: batasi ke user milik merchant pemanggil dan aktifkan kembali `@RequirePermission`. **Celah ini sudah ada sekarang** dan sebaiknya diperbaiki lebih dulu, tanpa menunggu ADR ini.
- Endpoint baru untuk merchant: buat, ubah, hapus role, dan atur izinnya.
- `/admin/roles` memakai service yang sama. Ia hanya mengelola role sistem dan tetap dijaga `AdminGuard`.
- `admin/users/admin-users.service.ts` (`assignRole`): role merchant hanya boleh ditugaskan ke user dari merchant yang sama.

**Pengecekan owner**

Saat ini owner dikenali dari nama. Ubah menjadi `name = 'owner'` **dan** `merchant_id IS NULL`:

- `common/guards/permission.guard.ts`
- `transactions/transactions.service.ts`
- `shifts/shifts.service.ts`
- `auth/auth.service.ts` (registrasi: `findFirst` harus mengambil role sistem)

Klien (`apps/merchant/src/helpers/auth.ts`, `apps/mobile/src/modules/shift/pages/Shift.tsx`) juga memeriksa nama `owner`. Keduanya tetap aman tanpa diubah karena nama itu dicadangkan (aturan 8), sehingga aplikasi mobile yang sudah terpasang tetap berjalan.

## Perubahan UI

- **Web merchant:** halaman kelola role (daftar, buat, ubah izin, hapus), dengan izin dikelompokkan per modul.
- `AssignOutletModal.vue` di merchant dan admin: tampilkan hanya role yang boleh ditugaskan.
- **Mobile:** tidak ada perubahan. Izin sudah dibaca dari data login.

## Tahapan

1. Perbaiki `getUserRoles` (terpisah, segera).
2. Migrasi skema dan backfill izin owner.
3. Scoping API, pengecekan owner, aturan 1–8, beserta tesnya.
4. Halaman kelola role di web.

### Tes minimum

- Merchant A tidak bisa melihat, mengubah, atau menugaskan role merchant B.
- User tidak bisa menambah izin yang tidak ia miliki, lewat ubah role maupun penugasan.
- Merchant tidak bisa menugaskan `admin`, membuat role bernama `owner`, atau mencabut owner terakhir.
- Menyalin role sistem tidak mengubah izin user merchant lain.

## Konsekuensi

**Positif:** tiap merchant bisa mengatur akses sesuai cara kerjanya; role yang ada tidak perlu dimigrasikan datanya.

**Negatif:** semua query role harus di-scope; izin baru harus ikut ditambahkan ke salinan role; dukungan pelanggan perlu memeriksa role tiap merchant.

## Alternatif yang ditolak

- **Izin tambahan per user:** sulit diaudit dan tidak bisa dipakai ulang.
- **Menyalin semua role sistem ke setiap merchant saat registrasi:** butuh migrasi data besar, dan setiap izin baru harus disebar ke semua merchant.
