# Rancangan RBAC per Merchant

Status: RENCANA, belum dikerjakan. Bagian 1 menggambarkan keadaan kode saat rencana ini ditulis.
Tanda: **[kode]** terbukti dari kode. **[terbuka]** masih perlu keputusan.

## 1. Keadaan sekarang

- `roles`, `permissions`, dan `role_permissions` berlaku global, dipakai semua merchant. Hanya admin platform yang mengubahnya (`/admin/*`). [kode]
- Penetapan role sudah per outlet: `user_roles` berisi user, role, dan outlet. [kode]
- `roles.name` unik secara global. [kode]
- API mengenali owner dari **nama** role `owner`. [kode]
- `GET /rbac/roles` mengembalikan semua role tanpa izin khusus. [kode]
- `assignRoleToUser` hanya memeriksa bahwa role-nya ada. Outlet tujuan diperiksa `PermissionGuard`. [kode]

## 2. Keputusan rancangan

1. **Definisi role per merchant, bukan per outlet.** Penetapan per outlet sudah ada, jadi "Kasir di Outlet A, Manager di Outlet B" sudah bisa. Role per outlet hanya menambah salinan yang harus diurus.
2. **Daftar izin tetap global** dan dikelola sistem. Merchant hanya memilih.
3. **Owner ditandai kolom, bukan nama.** Kolom `roles.is_owner`, hanya diisi sistem. Tanpa ini, siapa pun yang bisa membuat role bernama `owner` mendapat akses penuh.
4. **Role owner terkunci:** tidak bisa dihapus, diganti nama, atau dikurangi izinnya.
5. **Tidak bisa memberi lebih dari yang dimiliki.** Pemegang `role.assign` atau pengelola role tidak bisa memberi izin yang tidak ia punya, dan hanya owner yang bisa memberi role owner.

## 3. Perubahan data

| Tabel | Perubahan |
|---|---|
| `roles` | Tambah `merchant_id` dan `is_owner`. Unik menjadi `(merchant_id, name)` |
| `role_permissions` | Tidak berubah |
| `user_roles` | Tidak berubah, `role_id` diarahkan ke salinan milik merchant |

Migrasi:

1. Salin setiap role global beserta izinnya ke setiap merchant.
2. Arahkan `user_roles.role_id` ke salinan milik merchant pemilik outlet.
3. Set `is_owner` pada salinan role `owner`.
4. Hapus role global, lalu wajibkan `merchant_id`.

Hitung jumlah baris `user_roles` dan izin efektif per user sebelum dan sesudah. Keduanya harus sama. Uji di salinan database dan periksa isi produksi sebelum dijalankan.

## 4. Tahapan

### [ ] R1. Penanda owner
Tambah `is_owner`, lalu ganti semua pemeriksaan nama `owner`:

- `apps/api`: `common/guards/permission.guard.ts`, `outlets/assign-owners.ts`, `auth/auth.service.ts`, `transactions/transactions.service.ts`, `wallets/wallets.service.ts`
- `apps/merchant`: `helpers/auth.ts`, `modules/wallet/components/WalletFormDialog.vue`. Respons login perlu membawa `is_owner`.

Bisa dirilis sendiri, sebelum role dipindahkan.

### [ ] R2. Skema dan migrasi
Bagian 3. Pendaftaran merchant (`register`) membuat role bawaan untuk merchant baru.

### [ ] R3. Batasan di API
- Semua query `roles` disaring dengan `merchant_id` dari JWT, termasuk `GET /rbac/roles`.
- `assignRoleToUser` dan pencabutan menolak role milik merchant lain.
- Terapkan keputusan 4 dan 5.
- Merchant tidak boleh kehilangan owner terakhir.

### [ ] R4. Layar
- Web merchant: daftar, buat, dan ubah role.
- `apps/admin`: halaman role memilih merchant, atau hanya mengelola templat bawaan.

## 5. Pertanyaan terbuka

1. **[terbuka]** Apakah merchant boleh membuat role baru, atau hanya mengubah izin role bawaan?
2. **[terbuka]** Bila izin baru ditambahkan sistem, apakah otomatis masuk ke role bawaan semua merchant?
3. **[terbuka]** `apps/merchant` masih memperlakukan nama role `admin` dan `superadmin` secara khusus (`isUserNotAdmin`). Masih dipakai?
4. **[terbuka]** Perubahan izin terasa di web setelah login ulang, karena izin disimpan saat login. Cukup, atau perlu dimuat ulang?
