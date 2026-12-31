// Drawn by hand: html2canvas cannot parse the oklch colors Tailwind v4 emits.
export interface QrPoster {
  name: string;
  secret?: string | null;
  url: string;
  /** Data URL of the QR code. */
  qr: string;
}

export const drawQrPoster = async ({ name, secret, url, qr }: QrPoster) => {
  const image = new Image();
  image.src = qr;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 1180;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';

  const text = (value: string, y: number, font: string, color: string) => {
    ctx.font = `${font} Arial, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, canvas.width / 2, y, canvas.width - 80);
  };

  text('SCAN UNTUK PESAN', 90, 'bold 28px', '#0f766e');
  text(name, 160, 'bold 56px', '#0f172a');
  text('Scan QR lalu masukkan kode rahasia untuk mulai memesan.', 215, '26px', '#64748b');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 140, 260, 560, 560);
  text('SCAN URL', 890, 'bold 22px', '#94a3b8');
  text(url, 935, '26px', '#334155');
  text('KODE RAHASIA', 1020, 'bold 22px', '#94a3b8');
  text(secret || 'BELUM DIATUR', 1085, 'bold 48px', '#0f172a');

  return canvas;
};

export const downloadQrPoster = async (poster: QrPoster, filename: string) => {
  const link = document.createElement('a');
  link.href = (await drawQrPoster(poster)).toDataURL('image/png');
  link.download = filename;
  link.click();
};
