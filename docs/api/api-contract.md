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

`cash_session_required` (boolean, opsional, default `true`) — setelan buka/tutup kasir per outlet. Diterima di body `POST /outlets` dan `PATCH /outlets/:id` (lewat `CreateOutletDto`), dan ikut pada respons outlet (`GET /outlets`, `GET /outlets/:id`) sebagai kolom `outlets.cash_session_required`.

Mengubah `cash_session_required` menjadi `false` lewat `PATCH /outlets/:id` ditolak 400 (`Tutup kasir yang masih terbuka sebelum mematikan buka/tutup kasir`) bila outlet masih punya sesi kasir terbuka.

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
payment_method — wajib: cash, qris, e-wallet, atau debit
cash_received, change_amount — opsional, khusus tunai
is_offline     — opsional
```

`shift_id` tidak lagi diterima (400). Metode bayar harus punya wallet tujuan di outlet. Bila `outlets.cash_session_required = true`, `POST /transactions` (termasuk bayar-nanti) dan pembayaran tunai ditolak 400 (`Kasir belum dibuka`) selama laci tutup. Pembayaran dicatat sebagai `penjualan` di wallet, dalam transaksi database yang sama.

`POST /transactions` dan `PATCH /transactions/:id/pay` menerima `cash_wallet_id` opsional: laci kasir perangkat, untuk semua metode bayar. Wajib bila outlet punya lebih dari satu laci aktif (400 `Pilih laci kasir`); laci nonaktif atau milik outlet lain ditolak 400 (`Laci kasir tidak tersedia`). Tunai masuk ke laci itu; metode lain tetap ke wallet tujuannya, tetapi tercatat di sesi laci itu. Pesanan bayar-nanti tidak perlu laci: cukup ada satu laci yang buka.

`POST /transactions/:id/cancel` menerima `refund_wallet_id` opsional (default: wallet penerima pembayaran). Penjualan yang sudah dibayar dicatat sebagai `refund`. Refund tunai saat laci tutup ditolak 400 bila outlet mewajibkan buka kasir. Pembatalan bersamaan ditolak 409.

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
date_from    — filter date range start
date_to      — filter date range end
payment_method — filter by payment method
order_source — 'pos' | 'customer'
order_status — filter by status
page, limit, search
```

---

## Cash Session & Wallet Endpoints

```txt
GET    /cash-sessions/outlet/:outlet_id/active        — status kasir (wallet_id opsional, default laci utama) dan daftar laci tanpa saldo
GET    /cash-sessions/outlet/:outlet_id/daily-report  — sesi satu hari (date=YYYY-MM-DD)
GET    /cash-sessions?outlet_id=                      — riwayat (outlet_id wajib)
POST   /cash-sessions                                 — buka kasir { outlet_id, opening_cash, wallet_id? }
GET    /cash-sessions/:id                             — detail sesi
PATCH  /cash-sessions/:id/close                       — tutup kasir { closing_cash }
GET    /cash-sessions/:id/audit-log
GET    /wallets?outlet_id=                            — daftar wallet, tanpa saldo
POST   /wallets/:id/entries                           — uang keluar-masuk laci
GET    /wallets/balances?outlet_id=                   — saldo wallet (wallet.read; tanpa outlet_id: semua yang boleh dilihat)
GET    /wallets/:id/entries?date_from&date_to&page&limit — riwayat wallet, terbaru dulu (wallet.read)
POST   /wallets/:id/movements                        — pemasukan, pengeluaran, pindah dana (wallet.create)
POST   /wallets/:id/adjust                           — isi saldo sebenarnya: saldo awal atau penyesuaian (wallet.create)
POST   /wallets, PATCH /wallets/:id                  — tambah, ubah, nonaktifkan wallet (wallet.manage)
GET    /outlets/:outlet_id/payment-wallets           — tujuan tiap metode bayar (wallet.manage)
PUT    /outlets/:outlet_id/payment-wallets           — {methods:[{payment_method, wallet_id}]}, hanya yang dikirim berubah
GET    /entry-categories                                — kategori buatan sendiri, termasuk nonaktif (wallet.read atau cash_session.update)
POST   /entry-categories                                — {name, direction, base_category} (wallet.manage)
PATCH  /entry-categories/:id                            — {name?, base_category?, is_active?}; base_category terkunci setelah dipakai
                                                          movements dan entries menerima category_id sebagai pengganti category
POST   /wallet-entries/:id/reverse                      — {note?}: koreksi dengan catatan pembalik; pindah dana dibalik keduanya (wallet.manage)
GET    /reports/cash-flow                               — ?date_from&date_to&outlet_id&wallet_id: saldo awal, masuk/keluar per kategori, saldo akhir (wallet.read)
GET    /reports/export/cash-flow                        — sama, berkas Excel (report.export, dibatasi wallet yang boleh dibaca)
GET    /reports/purchases                               — ?date_from&date_to&outlet_id: total, dibayar, dan utang per supplier, serta jumlah per barang (purchase.read)
GET    /reports/export/purchases                        — satu baris per barang, berkas Excel (report.export, dibatasi outlet dengan purchase.read)
GET    /suppliers?search&is_active&page&limit           — daftar supplier (purchase.read)
POST   /suppliers, PATCH /suppliers/:id                 — {name, phone?, note?}, ubah juga is_active; tidak bisa dihapus (purchase.create)
GET    /suppliers/payables?outlet_id=                   — sisa utang, yang lewat jatuh tempo, dan yang jatuh tempo dalam 7 hari (due_soon) per supplier, sebatas outlet pengguna (purchase.read)
GET    /purchases?outlet_id&supplier_id&status&date_from&date_to&page&limit — status: open, overdue, paid, cancelled (purchase.read)
GET    /purchases/cost?product_id=                      — modal sekarang dan total stok semua outlet, untuk pratinjau modal baru (purchase.create)
GET    /purchases/price-history?product_id=             — 10 harga beli terakhir, tanpa yang dibatalkan, sebatas outlet pengguna (purchase.read)
GET    /purchases/unlinked-spending?outlet_id&date_from&date_to? — belanja_stok yang belum terhubung ke pembelian, 50 terbaru (purchase.create)
GET    /purchases/:id                                   — barang dan pembayaran (purchase.read)
POST   /purchases                                       — {outlet_id, purchased_on, items:[{product_id, qty, subtotal}], client_ref, supplier_id?, due_on?, invoice_no?, note?, payment?:{wallet_id, amount, occurred_at?}, entry_ids?}
                                                          menambah stok, mengubah harga modal, mencatat uang keluar (purchase.create; membayar juga wallet.create)
PATCH  /purchases/:id                                   — {supplier_id?, due_on?, invoice_no?, note?, items?:[{id, subtotal}]}: hanya yang dikirim berubah, null mengosongkan; jumlah barang tidak bisa diubah; cost_kept seperti pembatalan (purchase.manage)
POST   /purchases/:id/payments                          — {wallet_id, amount, client_ref, occurred_at?}: bayar utang, paling banyak sebesar sisanya (purchase.create dan wallet.create)
POST   /purchases/:id/link-spending                     — {entry_ids}: catatan belanja_stok yang sudah ada dihitung sebagai pembayaran, tanpa uang keluar lagi (purchase.create)
POST   /purchases/:id/cancel                            — {reason}: stok, modal, dan pembayaran dikembalikan; cost_kept berisi produk yang modalnya tidak dikembalikan (purchase.manage; bila sudah dibayar juga wallet.manage)
```

Izinnya `cash_session.create`, `.read`, `.update`, dan `.view_expected`. Bentuk permintaan, kategori, dan aturannya ada di [cash-wallet-api.md](../product/cash-wallet-api.md) dan [cash-wallet-plan.md](../product/cash-wallet-plan.md).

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

### Katalog pelanggan: status kasir (rute di `CustomerCatalogController`)

```txt
GET    /catalog/shift-status?outlet_id=   — publik
POST   /catalog/orders                    — publik, header x-customer-session-token
```

`GET /catalog/shift-status` mengembalikan `{ cash_session_required, is_open, status }`.

`POST /catalog/orders` (outlet harus aktif, 404 bila tidak): bila `cash_session_required = true`, butuh sesi kasir terbuka, tanpa itu ditolak 400 (`Kasir outlet belum dibuka`).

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
