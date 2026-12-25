/** Money and date text, shared by every screen. No imports: the *.check.ts files run it in plain Node. */

export const money = (n: number) => Number(n.toFixed(2));

export function rupiah(value: string | number): string {
  const n = money(Number(value));
  const [whole, cents] = Math.abs(n).toString().split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp${grouped}${cents ? `,${cents.padEnd(2, '0')}` : ''}`;
}

export const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

export const time = (value?: string | null) =>
  value ? new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
