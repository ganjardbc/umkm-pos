// Mirrors merchant web: packages/ui/src/styles/variables-orange.css + PrimeVue Aura (slate surfaces).
// React Native cannot read CSS variables, so change both together. No custom font: web uses the system font.
export const colors = {
  primary: '#FE7A36',
  primary50: '#FEE9E0',
  primary600: '#E66A2E',
  white: '#fff',
  text: '#334155',
  muted: '#64748b',
  label: '#6b7280',
  faint: '#9ca3af',
  border: '#cbd5e1',
  divider: '#e2e8f0',
  danger: '#ef4444',
  success: '#059669',
  appBg: '#FDFBFF',
  imageBg: '#f9fafb',
};

/** PrimeVue Aura Tag severities. */
export const tags = {
  success: { bg: '#dcfce7', fg: '#15803d' },
  secondary: { bg: '#f1f5f9', fg: '#475569' },
  info: { bg: '#e0f2fe', fg: '#0369a1' },
  warn: { bg: '#ffedd5', fg: '#c2410c' },
  danger: { bg: '#fee2e2', fg: '#b91c1c' },
};

export const radius = { md: 6, xl: 12, full: 999 };

/** Compact phone scale: Material 3 body/label sizes, never below the 11pt minimum of Apple HIG. */
export const font = { caption: 12, label: 13, body: 14, lead: 16, title: 20, heading: 28 };

/** Dashboard figures, the web's Tailwind *-600 colors. */
export const stats = { blue: '#2563eb', green: '#16a34a', red: '#dc2626', orange: '#ea580c', purple: '#9333ea' };
