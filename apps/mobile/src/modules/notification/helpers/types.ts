// Ported from the web's notification/services/constants.ts.
type Tone = 'green' | 'blue' | 'amber' | 'violet' | 'slate';
type Config = { label: string; icon: 'cart' | 'plus' | 'box' | 'clock' | 'info' | 'bell'; tone: Tone; route?: string };

export const TONES: Record<Tone, { bg: string; fg: string }> = {
  green: { bg: '#f0fdf4', fg: '#16a34a' },
  blue: { bg: '#eff6ff', fg: '#2563eb' },
  amber: { bg: '#fffbeb', fg: '#d97706' },
  violet: { bg: '#f5f3ff', fg: '#7c3aed' },
  slate: { bg: '#f1f5f9', fg: '#475569' },
};

const TYPES: Record<string, Config> = {
  order_created: { label: 'Pesanan Baru', icon: 'cart', tone: 'green', route: '/transactions' },
  order_item_added: { label: 'Tambahan Pesanan', icon: 'plus', tone: 'blue', route: '/transactions' },
  transaction: { label: 'Transaksi', icon: 'cart', tone: 'blue', route: '/transactions' },
  inventory: { label: 'Stok', icon: 'box', tone: 'amber', route: '/stock' },
  cash_session: { label: 'Kasir', icon: 'clock', tone: 'violet', route: '/cash-session' },
  system: { label: 'Sistem', icon: 'info', tone: 'slate' },
  general: { label: 'Umum', icon: 'bell', tone: 'slate' },
};

const DETAIL: Record<string, string> = {
  transaction: '/transaction',
  cash_session: '/cash-session',
  product: '/products',
  outlet: '/outlet',
};

export const notificationType = (type?: string | null) => TYPES[type ?? ''] ?? TYPES.general;

/** The entity's detail page when known, else the list of the notification's type. */
export function notificationTarget(item: { type?: string | null; ref_type?: string | null; ref_id?: string | null }) {
  const detail = DETAIL[item.ref_type ?? ''];
  if (detail && item.ref_id) return { path: `${detail}/${item.ref_id}`, isDetail: true };
  const list = notificationType(item.type).route;
  return list ? { path: list, isDetail: false } : null;
}

/** dayjs `fromNow()` in Indonesian, with its thresholds; the web shows the same words. */
export function relativeTime(iso: string, now = Date.now()) {
  // A little clock skew must not read as "in the future".
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  const m = Math.round(s / 60);
  const h = Math.round(s / 3600);
  const d = Math.round(s / 86400);
  const month = Math.round(d / 30.44);
  const text =
    s < 45 ? 'beberapa detik'
    : s < 90 ? 'semenit'
    : m < 45 ? `${m} menit`
    : m < 90 ? 'sejam'
    : h < 22 ? `${h} jam`
    : h < 36 ? 'sehari'
    : d < 26 ? `${d} hari`
    : d < 46 ? 'sebulan'
    : month < 11 ? `${month} bulan`
    : month < 18 ? 'setahun'
    : `${Math.round(d / 365)} tahun`;
  return `${text} yang lalu`;
}
