# ERD Summary — WisataPOS

## Core Entities

```
merchants
  id, slug, name, phone, address, logo, logo_upload_id
  → outlets (1:N)
  → users (1:N)
  → products (1:N)
  → product_categories (1:N)
  → store_tables (1:N)
  → customer_sessions (1:N)
  → daily_reports (1:N)
  → outlet_product_inventory (1:N)
  → inventory_movements (1:N)

outlets
  id, merchant_id, slug, name, location, is_active, guest_session_secret
  shift_required (BOOLEAN / TINYINT(1), NOT NULL, default true)
    — true: kasir wajib dibuka sebelum transaksi; false: buka/tutup kasir tidak dipakai
    — migrasi: apps/api/prisma/migrations/add_outlets_shift_required.sql
  → cash_sessions (1:N)
  → wallets (1:N)
  → outlet_payment_wallets (1:N)
  → transactions (1:N)
  → user_roles (1:N)
  → store_tables (1:N)
  → customer_sessions (1:N)
  → notifications (1:N)
  → outlet_product_inventory (1:N)
  → inventory_movements (1:N)

users
  id, merchant_id, username, name, email, password_hash, is_active, avatar
  → user_roles (1:N)
  → cash_sessions (dibuka / ditutup) (1:N)
  → transactions (1:N)
  → notifications (1:N)

products
  id, merchant_id, name, price, cost, stock_qty, category_id, image, upload_id
  → transaction_items (1:N)
  → stock_logs (1:N)
  → outlet_product_inventory (1:N)
  → inventory_movements (1:N)

product_categories
  id, merchant_id, name, description
  → products (1:N)
```

---

## RBAC Entities

```
roles
  id, name, description
  → role_permissions (1:N)
  → user_roles (1:N)

permissions
  id, code, description
  → role_permissions (1:N)

role_permissions
  role_id, permission_id (composite PK)

user_roles
  user_id, role_id, outlet_id (composite PK)
  — outlet-scoped role assignment
```

---

## Transaction Entities

```
transactions
  id, outlet_id, user_id, cashier_id
  cash_session_id (nullable) — sesi tempat uang tunai diterima
  shift_id, paid_shift_id — tidak lagi ditulis; dihapus di migrasi pembersihan
  payment_method, total_amount, cash_received, change_amount
  order_source (pos | customer), order_status
  customer_session_id, table_id
  customer_name_snapshot, customer_phone_snapshot
  is_offline, device_id, is_cancelled
  → transaction_items (1:N)

transaction_items
  id, transaction_id, product_id
  product_name_snapshot, price_snapshot (IMMUTABLE)
  qty, subtotal, customer_note, cost_snapshot
```

---

## Cash & Wallet Entities

```
wallets
  id, merchant_id, outlet_id (nullable), name, type (cash | bank | ewallet), is_active

outlet_payment_wallets
  outlet_id, payment_method (composite PK), wallet_id

wallet_entries  — buku uang, append-only; saldo = masuk - keluar
  id, merchant_id, wallet_id, outlet_id, cash_session_id, transaction_id, transfer_id,
  reverses_entry_id, direction (in | out), amount (> 0), category, note, client_ref,
  occurred_at, created_at, created_by
  — unique (transaction_id, category), unique (merchant_id, client_ref)

cash_sessions
  id, outlet_id, wallet_id, open_wallet_id (unique: satu sesi terbuka per laci), status,
  opening_cash, closing_cash, expected_cash, cash_difference, dibuka/ditutup oleh dan kapan

cash_session_audit_logs
  id, cash_session_id, action, user_id, action_details (JSON)
```

Tabel lama `shifts`, `shift_participants`, `shift_cash_entries`, dan `shift_audit_logs` masih ada di database tanpa dipakai kode, sampai migrasi pembersihan.

---

## Stock Entities

```
stock_logs
  id, product_id, change_qty, reason, ref_id
  — append-only audit trail

outlet_product_inventory
  id, merchant_id, outlet_id, product_id, stock_qty
  — per-outlet stock level

inventory_movements
  id, merchant_id, outlet_id, product_id
  movement_type, qty, ref_id, note
```

---

## Customer Self-Order Entities

```
store_tables
  id, merchant_id, outlet_id, code, name, capacity, is_active

customer_sessions
  id, merchant_id, outlet_id, session_token (unique), secret_code
  customer_name, customer_phone, selected_table_id
  status (active | expired | completed), expires_at
```

---

## Other Entities

```
uploads
  id, original_name, mime_type, size, s3_key, bucket, uploaded_by_id

notifications
  id, user_id, outlet_id, title, message, type, is_read

daily_reports
  id, merchant_id, outlet_id, report_date
  total_sales, total_transactions
  — unique (merchant_id, outlet_id, report_date)
```
