# API Contract — WisataPOS

## Base

```txt
Base URL: /api (atau sesuai config server)
Format: JSON only
Auth: Bearer JWT
```

---

## Response Format

### Success (single object)

```json
{
  "success": true,
  "data": { ... }
}
```

### Success (list + pagination)

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "total_pages": 10
  }
}
```

### Error

```json
{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE"
}
```

---

## Auth Endpoints

```txt
POST   /auth/register        — Register merchant + user pertama
POST   /auth/login           — Login, return access_token + refresh_token
POST   /auth/refresh         — { refresh_token }, return a new pair (401 if revoked/expired)
POST   /auth/logout          — { refresh_token }, revoke it
GET    /auth/me              — Get current user profile
POST   /auth/logout          — Logout (clear token)
```

---

## Merchant Endpoints

```txt
GET    /merchants/me         — Get current merchant profile
PATCH  /merchants/me         — Update merchant profile
```

---

## Outlet Endpoints

```txt
GET    /outlets              — List outlets (merchant-scoped)
POST   /outlets              — Create outlet
GET    /outlets/:id          — Get outlet detail
PATCH  /outlets/:id          — Update outlet
DELETE /outlets/:id          — Delete outlet
```

`shift_required` (boolean, opsional, default `true`) — setelan buka/tutup kasir per outlet. Diterima di body `POST /outlets` dan `PATCH /outlets/:id` (lewat `CreateOutletDto`), dan ikut pada respons outlet (`GET /outlets`, `GET /outlets/:id`) sebagai kolom `outlets.shift_required`.

Mengubah `shift_required` menjadi `false` lewat `PATCH /outlets/:id` ditolak 400 (`Tutup shift yang masih terbuka sebelum mematikan buka/tutup kasir`) bila outlet masih punya shift `open`; update dibatalkan (satu transaksi database) sehingga nilai tidak berubah. Mengubahnya ke `true` tidak punya pemeriksaan tambahan. Izin yang dibutuhkan sama dengan update outlet (`outlet.update`; ditolak 403 bila tidak ada).

---

## User Endpoints

```txt
GET    /users                — List users (merchant-scoped)
POST   /users                — Create user
GET    /users/:id            — Get user detail
PATCH  /users/:id            — Update user
DELETE /users/:id            — Deactivate user
```

---

## RBAC Endpoints

```txt
GET    /rbac/roles           — List roles
POST   /rbac/roles           — Create role
GET    /rbac/roles/:id       — Get role detail
PATCH  /rbac/roles/:id       — Update role
DELETE /rbac/roles/:id       — Delete role

GET    /rbac/permissions     — List all permissions
POST   /rbac/roles/:id/permissions  — Assign permissions to role

GET    /rbac/user-roles      — List user roles
POST   /rbac/user-roles      — Assign role to user at outlet
DELETE /rbac/user-roles/:userId/:roleId/:outletId — Remove user role
```

---

## Product Endpoints

```txt
GET    /products             — List products (merchant-scoped)
POST   /products             — Create product
GET    /products/:id         — Get product detail
PATCH  /products/:id         — Update product
DELETE /products/:id         — Delete product

GET    /product-categories   — List categories
POST   /product-categories   — Create category
PATCH  /product-categories/:id — Update category
DELETE /product-categories/:id — Delete category
```

Query params untuk `GET /product-categories`:

```txt
search       — search categories by name or description (case-insensitive)
page, limit
```

Query params untuk `GET /products`:

```txt
outlet_id    — include outlet-level inventory in product list
category_id  — filter by category
search       — search products by name (case-insensitive)
page, limit
```

---

## Transaction Endpoints

```txt
GET    /transactions         — List transactions (outlet-scoped, with filters)
POST   /transactions         — Commit POS transaction (atomic)
GET    /transactions/:id     — Get transaction detail
POST   /transactions/:id/cancel — Cancel transaction (atomic)
PATCH  /transactions/:id/status — Update transaction status (customer orders)
PATCH  /transactions/:id/pay — Pay a previously unpaid (pending) transaction
```

`PATCH /transactions/:id/pay` body:

```txt
payment_method — wajib (mis. cash, qris, transfer)
cash_received, change_amount — opsional, khusus tunai
is_offline     — opsional
shift_id       — UUID shift penerima pembayaran (opsional di DTO; aturan wajib ditegakkan service, lihat di bawah)
```

Perilaku menurut `outlets.shift_required` outlet transaksi:

- Setelan hidup (`true`): `payment_method = 'cash'` tanpa `shift_id` ditolak 400 (`shift_id is required for cash payment`). Non-tunai boleh tanpa `shift_id`.
- Setelan mati (`false`): `shift_id` yang dikirim diabaikan, `paid_shift_id` disimpan `null`; pembayaran tunai tanpa shift diterima.

Bila `shift_id` dikirim (dan setelan hidup), divalidasi seperti pembuatan transaksi POS: shift harus open, user peserta aktif shift, outlet milik merchant. Pembayaran tunai tanpa `shift_id` ditolak 400 (`shift_id is required for cash payment`); shift tidak tersedia ditolak 400; bukan peserta ditolak 403. Pesanan tetap belum dibayar bila ditolak. Transaksi yang sudah dibayar atau dibatalkan ditolak 400.

`POST /transactions`: setelan hidup, `shift_id` wajib (tanpa itu ditolak 400 `shift_id is required for POS transactions`; tidak ada transaksi dan stok tidak berubah) dan divalidasi seperti sebelumnya. Setelan mati, `shift_id` dari klien diabaikan dan `shift_id` serta `paid_shift_id` disimpan `null`; stok tetap berkurang untuk transaksi dibayar langsung. Outlet tidak ditemukan / bukan milik merchant: 404.

`transactions.paid_shift_id` terisi dengan `shift_id` request (null bila tidak dikirim, mis. non-tunai tanpa shift). Pada `POST /transactions`, `paid_shift_id` = `shift_id` bila dibayar langsung (bukan `pending`), dan kosong bila `pending`. Hanya transaksi tunai dengan `paid_shift_id` = shift yang masuk perhitungan `expected_cash` shift tersebut (bukan `shift_id` pembuat pesanan).

### Aturan Otorisasi Outlet (Outlet Access Control)
Untuk memastikan keamanan multi-tenant dan isolasi data, seluruh endpoint transaksi memberlakukan aturan otorisasi berbasis outlet:
- **Role Owner**: Pengguna dengan role `owner` pada merchant memiliki akses penuh ke seluruh outlet di bawah merchant tersebut.
- **Role Non-Owner**: Pengguna lain (seperti kasir) dibatasi hanya pada outlet yang terdaftar untuk mereka di `user_roles`.
- **GET /transactions**: Jika query parameter `outlet_id` disertakan, sistem memvalidasi kepemilikan merchant dan otorisasi akses user ke outlet tersebut (mengembalikan 403 Forbidden jika tidak berhak). Jika tidak disertakan, sistem otomatis memfilter dan mengembalikan transaksi hanya dari outlet-outlet yang diperbolehkan bagi user.
- **POST /transactions**: Menolak request dengan status 403 Forbidden jika user tidak memiliki akses/role pada `outlet_id` yang dikirim di body payload.
- **GET /transactions/:id**, **POST /transactions/:id/cancel**, dan **PATCH /transactions/:id/status**: Memastikan transaksi yang dicari berada di outlet yang diperbolehkan bagi user. Jika transaksi berada di outlet lain yang tidak dapat diakses user, mengembalikan status 404 Not Found.

Query params untuk list:

```txt
outlet_id    — filter by outlet
shift_id     — filter by shift
date_from    — filter date range start
date_to      — filter date range end
payment_method — filter by payment method
order_source — 'pos' | 'customer'
order_status — filter by status
page, limit, search
```

---

## Shift Endpoints

```txt
GET    /shifts               — List shifts (outlet-scoped)
GET    /shifts/outlet/:outlet_id/setting — Setelan shift outlet: { outlet_id, shift_required } (izin shift.read)
POST   /shifts               — Open shift (body: outlet_id, opening_cash)
GET    /shifts/:id           — Get shift detail
PATCH  /shifts/:id/close     — Close shift (body: closing_cash)
POST   /shifts/:id/cash-entries — Catat kas masuk/keluar pada shift open (izin shift.update)
POST   /shifts/:id/participants — Add participant to shift
DELETE /shifts/:id/participants/:userId — Remove participant
```

### Setelan shift outlet

`GET /shifts/outlet/:outlet_id/setting` (izin `shift.read`) mengembalikan `{ outlet_id, shift_required }`, dengan `merchant_id` dari JWT. Outlet tidak ditemukan atau milik merchant lain: 404.

`POST /shifts` saat `outlets.shift_required = false` ditolak 400 (`Pengaturan buka/tutup kasir outlet ini sedang mati, shift tidak bisa dibuka`) dan tidak ada shift dibuat. Pemeriksaan ini setelah validasi outlet milik merchant (404 bila bukan).

### Kas shift (cash tracking)

`POST /shifts` body:

```txt
outlet_id     — UUID, wajib
opening_cash  — wajib, angka, >= 0, maks 2 desimal, maks 999999999999.99
```

`PATCH /shifts/:id/close` body:

```txt
closing_cash  — wajib, angka, >= 0, maks 2 desimal, maks 999999999999.99
```

Nilai kas tidak valid atau hilang ditolak 400 (validasi DTO) dan shift tidak dibuat / tetap open. Menutup shift yang sudah closed ditolak 400 (`Shift is already closed`), kas tidak berubah.

Saat close, dalam satu transaksi database: status menjadi `closed`, lalu
`expected_cash = opening_cash + SUM(total_amount) + kas masuk - kas keluar`; `SUM(total_amount)` dari transaksi dengan `paid_shift_id` = shift ini, `payment_method = 'cash'`, `is_cancelled = false` (opening_cash NULL dihitung 0); kas masuk/keluar = jumlah `shift_cash_entries` shift ini bertipe `in` / `out` (lihat Kas masuk/keluar di bawah). `cash_difference` dihitung dari `expected_cash` tersebut, yaitu `cash_difference = closing_cash - expected_cash`. Selisih tidak menghalangi penutupan. Pembulatan dua desimal.

Field kas pada respons detail shift (`POST /shifts`, `GET /shifts/:id`, `PATCH /shifts/:id/close`) dan pada item `GET /shifts`:

```txt
opening_cash     — kas awal; null untuk shift lama
closing_cash     — kas akhir; null selama shift open / shift lama
expected_cash    — kas diharapkan; null selama shift open / shift lama
cash_difference  — closing_cash - expected_cash; null selama shift open / shift lama
```

`PATCH /shifts/:id/close` mengembalikan detail shift lengkap (termasuk empat field kas di atas). Kolom `DECIMAL` dapat diserialisasi sebagai string atau angka oleh Prisma/JSON; klien mengonversi dengan `Number(...)`.

TODO: shape terserialisasi `Decimal` pada respons tidak diverifikasi dengan menjalankan API.

### Kas masuk/keluar (cash entries)

`POST /shifts/:id/cash-entries` (izin `shift.update`; `merchant_id` dan user dari JWT) mencatat satu entri kas pada shift yang masih open. Entri bersifat final (tidak ada endpoint ubah/hapus). Body:

```txt
type    — wajib, 'in' | 'out'
amount  — wajib, angka, >= 0.01, maks 2 desimal, maks 999999999999.99
reason  — wajib, string, di-trim, tidak boleh kosong, maks 255 karakter
```

Body tidak valid ditolak 400 (validasi DTO). Urutan pemeriksaan di service:

1. Shift tidak ditemukan / bukan milik merchant: 404 (`Shift with ID {id} not found`).
2. Shift tidak `open`: 400 (`Cannot record cash on a closed shift`).
3. Outlet `shift_required = false`: 400 (`Cash entries are not available when the outlet does not use shifts`).
4. User bukan peserta aktif shift (`participant_removed_at` null): 403 (`You are not an active participant`).

Sukses: 201, entri dan audit log `shift_audit_logs` (`action = cash_entry_added`, `action_details = { entry_id, type, amount }`) ditulis dalam satu transaksi database. Respons: `{ id, shift_id, type, amount, reason, created_by, created_by_name, created_at }`.

`GET /shifts/:id` (dan respons detail lain yang lewat `getShift`: `POST /shifts`, `PATCH /shifts/:id/close`) menambah field:

```txt
cash_entries    — daftar entri shift (urut created_at naik): { id, type, amount, reason, created_by, created_by_name, created_at }
total_cash_in   — jumlah amount bertipe 'in' (dibulatkan 2 desimal)
total_cash_out  — jumlah amount bertipe 'out' (dibulatkan 2 desimal)
```

Item `GET /shifts` (list) tidak memuat field ini.

---

## Stock Endpoints

```txt
GET    /stock/logs           — List stock logs (product-scoped)
POST   /stock/adjust         — Manual stock adjustment
GET    /stock/inventory      — Current stock per outlet
```

---

## Reports Endpoints

```txt
GET    /reports/daily        — Daily report (outlet + date range)
GET    /reports/summary      — Summary stats (merchant-wide)
GET    /reports/export/transactions — Export transaction history to CSV
```

Query params untuk `GET /reports/export/transactions`:

```txt
date_from    — filter date range start (YYYY-MM-DD)
date_to      — filter date range end (YYYY-MM-DD)
```

---

## Notification Endpoints

```txt
GET    /notifications        — List notifications (user-scoped)
PATCH  /notifications/:id/read — Mark as read
PATCH  /notifications/read-all — Mark all as read
```

---

## Upload Endpoints

```txt
POST   /uploads              — Upload file, return { upload_id, url }
```

---

## Store Table Endpoints

```txt
GET    /store-tables         — List tables (outlet-scoped)
POST   /store-tables         — Create table
PATCH  /store-tables/:id     — Update table
DELETE /store-tables/:id     — Delete table
```

---

## Customer Self-Order (Public Endpoints)

```txt
GET    /public/outlets/:slug/menu     — Get outlet menu (public, no auth)
POST   /public/sessions               — Create customer session
GET    /public/sessions/:token        — Get session info
POST   /public/orders                 — Submit customer order
GET    /public/orders/:sessionToken   — Get order status
```

### Katalog pelanggan: shift (rute di `CustomerCatalogController`)

```txt
GET    /catalog/shift-status?outlet_id=   — publik
POST   /catalog/orders                    — publik, header x-customer-session-token
```

`GET /catalog/shift-status` mengembalikan `{ shift_required, is_open, shift_id, status }`; `shift_required` adalah nilai `outlets.shift_required` outlet aktif.

`POST /catalog/orders` (outlet harus aktif, 404 bila tidak):
- `shift_required = true`: butuh shift `open` di outlet, tanpa itu ditolak 400 (`Shift outlet belum dibuka`); `shift_id` pesanan diisi shift open terbaru.
- `shift_required = false`: pesanan diterima tanpa shift, `shift_id` = `null`.

TODO: daftar rute `/public/...` di atas tidak cocok dengan rute `catalog/*` dan `customer-sessions/start` pada controller; tidak diubah karena di luar lingkup tiket ini.

---

## Pagination Standard

Request:

```txt
?page=1&limit=10&search=keyword&sort=created_at&order=desc
```

Response meta:

```json
{
  "page": 1,
  "limit": 10,
  "total": 100,
  "total_pages": 10
}
```
