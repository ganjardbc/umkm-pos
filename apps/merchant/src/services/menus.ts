const DEFAULT_FEATURE_FLAG = true;

// Dashboard
import { PREFIX_ROUTE_PATH as PRP_DASHBOARD } from '@/modules/dashboard/services/constants';
import { PERMISSIONS as DASHBOARD_PERMISSIONS } from '@/modules/dashboard/services/rbac.ts';

// Merchant & Outlet
import { PREFIX_ROUTE_PATH as PRP_MERCHANTS } from '@/modules/merchants/services/constants';
import { PERMISSIONS as MERCHANT_PERMISSIONS } from '@/modules/merchants/services/rbac.ts';
import { PERMISSIONS as OUTLET_PERMISSIONS } from '@/modules/outlet/services/rbac.ts';

// Product
import { PREFIX_ROUTE_PATH as PRP_PRODUCT } from '@/modules/product/services/constants';
import { PERMISSIONS as PRODUCT_PERMISSIONS } from '@/modules/product-lists/services/rbac';

// Stock
import { PREFIX_ROUTE_PATH as PRP_STOCK } from '@/modules/stock/services/constants';
import { PERMISSIONS as STOCK_PERMISSIONS } from '@/modules/stock/services/rbac.ts';

// Purchase
import { PATH_REPORT as PRP_REPORT_PURCHASE, PREFIX_ROUTE_PATH as PRP_PURCHASE } from '@/modules/purchase/services/constants';
import { PERMISSIONS as PURCHASE_PERMISSIONS } from '@/modules/purchase/services/rbac.ts';

// Transaction
import { PREFIX_ROUTE_PATH as PRP_TRANSACTION } from '@/modules/transaction/services/constants';
import { PERMISSIONS as TRANSACTION_PERMISSIONS } from '@/modules/transaction/services/rbac.ts';

// Cashier
import { PREFIX_ROUTE_PATH as PRP_CASHIER } from '@/modules/cashier/services/constants';
import { PERMISSIONS as CASHIER_PERMISSIONS } from '@/modules/cashier/services/rbac.ts';

// User
import { PREFIX_ROUTE_PATH as PRP_USER } from '@/modules/user/services/constants';
import { PERMISSIONS as USER_PERMISSIONS } from '@/modules/user/services/rbac.ts';

// Customers
import { PREFIX_ROUTE_PATH as PRP_CUSTOMERS } from '@/modules/customers/services/constants';
import { PERMISSIONS as CUSTOMER_PERMISSIONS } from '@/modules/customers/services/rbac.ts';

// Reports & cash sessions
import { PATH_EXPORTS as PRP_REPORT_EXPORTS, PATH_CASH_SESSIONS as PRP_REPORT_CASH, PATH_SALES as PRP_REPORT_SALES, PATH_OUTLETS as PRP_REPORT_OUTLETS } from '@/modules/reports/services/constants';
import { PERMISSIONS as REPORTS_PERMISSIONS, EXPORT_PERMISSIONS as REPORTS_EXPORT_PERMISSIONS } from '@/modules/reports/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_CASH_SESSION } from '@/modules/cash-session/services/constants';
import { PERMISSIONS as CASH_SESSION_PERMISSIONS } from '@/modules/cash-session/services/rbac.ts';

// Money
import { PREFIX_ROUTE_PATH as PRP_WALLET } from '@/modules/wallet/services/constants';
import { PERMISSIONS as WALLET_PERMISSIONS } from '@/modules/wallet/services/rbac.ts';

export default [
  {
    icon: 'pi pi-objects-column',
    label: 'Dashboard',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: DASHBOARD_PERMISSIONS,
    route: PRP_DASHBOARD,
  },

  // Penjualan
  {
    group: 'Penjualan',
    icon: 'pi pi-desktop',
    label: 'Kasir',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: CASHIER_PERMISSIONS,
    route: PRP_CASHIER,
  },
  {
    group: 'Penjualan',
    icon: 'pi pi-clock',
    label: 'Buka/Tutup Kasir',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: CASH_SESSION_PERMISSIONS,
    route: PRP_CASH_SESSION,
  },
  {
    group: 'Penjualan',
    icon: 'pi pi-list',
    label: 'Transaksi',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: TRANSACTION_PERMISSIONS,
    route: PRP_TRANSACTION,
  },
  {
    group: 'Penjualan',
    icon: 'pi pi-id-card',
    label: 'Pelanggan',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: CUSTOMER_PERMISSIONS,
    route: PRP_CUSTOMERS,
  },

  // Keuangan
  {
    group: 'Keuangan',
    icon: 'pi pi-money-bill',
    label: 'Kas & Rekening',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: WALLET_PERMISSIONS,
    route: PRP_WALLET,
  },

  // Inventori
  {
    group: 'Inventori',
    icon: 'pi pi-box',
    label: 'Produk',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: PRODUCT_PERMISSIONS,
    route: PRP_PRODUCT,
  },
  {
    group: 'Inventori',
    icon: 'pi pi-table',
    label: 'Stok',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: STOCK_PERMISSIONS,
    route: PRP_STOCK,
  },
  {
    group: 'Inventori',
    icon: 'pi pi-shopping-bag',
    label: 'Pembelian',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: PURCHASE_PERMISSIONS,
    route: PRP_PURCHASE,
  },

  // Manajemen
  {
    group: 'Manajemen',
    icon: 'pi pi-shop',
    label: 'Merchant & Outlet',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: [...MERCHANT_PERMISSIONS, ...OUTLET_PERMISSIONS],
    route: PRP_MERCHANTS,
  },
  {
    group: 'Manajemen',
    icon: 'pi pi-users',
    label: 'Pengguna',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: USER_PERMISSIONS,
    route: PRP_USER,
  },

  // Laporan
  {
    group: 'Laporan',
    icon: 'pi pi-chart-line',
    label: 'Laporan Penjualan',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: REPORTS_PERMISSIONS,
    route: PRP_REPORT_SALES,
  },
  {
    group: 'Laporan',
    icon: 'pi pi-sitemap',
    label: 'Perbandingan Outlet',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: REPORTS_PERMISSIONS,
    route: PRP_REPORT_OUTLETS,
  },
  {
    group: 'Laporan',
    icon: 'pi pi-wallet',
    label: 'Laporan Kasir',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: CASH_SESSION_PERMISSIONS,
    route: PRP_REPORT_CASH,
  },
  {
    group: 'Laporan',
    icon: 'pi pi-arrow-right-arrow-left',
    label: 'Arus Kas',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: WALLET_PERMISSIONS,
    route: '/cash-flow',
  },
  {
    group: 'Laporan',
    icon: 'pi pi-shopping-bag',
    label: 'Laporan Pembelian',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: PURCHASE_PERMISSIONS,
    route: PRP_REPORT_PURCHASE,
  },
  {
    group: 'Laporan',
    icon: 'pi pi-download',
    label: 'Ekspor Laporan',
    featureFlag: DEFAULT_FEATURE_FLAG,
    permissions: REPORTS_EXPORT_PERMISSIONS,
    route: PRP_REPORT_EXPORTS,
  },
];
