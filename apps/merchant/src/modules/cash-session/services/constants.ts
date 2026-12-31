export const FEATURE_NAME = 'cash-session';
export const MODULE_VERSION = '1.0.0';

export const PREFIX_ROUTE_PATH = '/cash-session';
export const PREFIX_ROUTE_NAME = 'cash-session';

// Tells the user where to go when the API refuses money because the drawer is closed.
export const withCashierHint = (message: string) =>
  message === 'Kasir belum dibuka' ? `${message}. Buka dulu di menu Buka/Tutup Kasir.` : message;
