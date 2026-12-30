const DEFAULT_WEB_URL = 'https://app.insell.id';

/** Web catalog URL opened by scanning an outlet QR code: `<origin>/menu/<outletId>`. */
export function customerCatalogUrl(outletId: string, webOrigin?: string): string {
  const base = (webOrigin?.trim() || DEFAULT_WEB_URL).replace(/\/+$/, '');
  return `${base}/menu/${outletId}`;
}

export function formatQrShareText(outletName: string, url: string, secret?: string | null): string {
  const lines = [`Katalog Pelanggan - ${outletName}`, `Link: ${url}`];
  if (secret) lines.push(`Kode Rahasia: ${secret}`);
  return lines.join('\n');
}
