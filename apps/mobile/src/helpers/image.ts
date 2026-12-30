/** What the API's upload endpoint accepts: it trusts the declared type, so never guess one. */
export function imageProblem(mimeType?: string | null, size?: number | null) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType ?? '')) return 'Pilih gambar JPG, PNG, atau WebP.';
  if ((size ?? 0) > 5 * 1024 * 1024) return 'Ukuran gambar maksimal 5 MB.';
  return '';
}
