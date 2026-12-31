/** Money and date text, shared by every screen. No imports: the *.check.ts files run it in plain Node. */

export const money = (n: number) => Number(n.toFixed(2));

export function rupiah(value: string | number): string {
  const n = money(Number(value));
  const [whole, cents] = Math.abs(n).toString().split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp${grouped}${cents ? `,${cents.padEnd(2, '0')}` : ''}`;
}

/** Thousand-separated whole number without the "Rp" prefix (for inputs that render their own prefix). */
export function thousands(value: string | number): string {
  const n = Math.round(Math.abs(Number(value) || 0));
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

/** A calendar date (YYYY-MM-DD...) as that local day, whatever the time zone. */
export const localDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`);

export const shortDate = (iso: string) => localDay(iso).toLocaleDateString('id-ID', { dateStyle: 'medium' });

export const time = (value?: string | null) =>
  value ? new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
