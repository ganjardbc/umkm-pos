import type { Ref } from 'react';
import QRCode from 'react-native-qrcode-svg';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';

const POSTER = { width: 840, height: 1180 };

// Call without a size: the export then has the view's own pixels. A size only enlarges the canvas.
export type PosterHandle = { toDataURL: (cb: (base64: string) => void) => void };

/** The web's outlet QR poster (utils/qrPoster.ts), drawn as SVG so it can be exported as a PNG. */
export function QrPoster(props: { name: string; url: string; secret?: string | null; ref?: Ref<PosterHandle> }) {
  const line = (value: string, y: number, size: number, fill: string, bold = false) => (
    <SvgText
      x={POSTER.width / 2}
      y={y}
      textAnchor="middle"
      // SVG text does not shrink by itself: scale a long name or URL down to fit.
      fontSize={Math.min(size, 760 / (value.length * 0.58))}
      fontWeight={bold ? 'bold' : 'normal'}
      fill={fill}
    >
      {value}
    </SvgText>
  );

  return (
    <Svg ref={props.ref as never} width={POSTER.width / 2} height={POSTER.height / 2} viewBox={`0 0 ${POSTER.width} ${POSTER.height}`}>
      <Rect width={POSTER.width} height={POSTER.height} fill="#ffffff" />
      {line('SCAN UNTUK PESAN', 90, 28, '#0f766e', true)}
      {line(props.name, 160, 56, '#0f172a', true)}
      {line('Scan QR lalu masukkan kode rahasia untuk mulai memesan.', 215, 26, '#64748b')}
      <G x={140} y={260}>
        <QRCode value={props.url} size={560} color="#111827" backgroundColor="#ffffff" />
      </G>
      {line('SCAN URL', 890, 22, '#94a3b8', true)}
      {line(props.url, 935, 26, '#334155')}
      {line('KODE RAHASIA', 1020, 22, '#94a3b8', true)}
      {line(props.secret || 'BELUM DIATUR', 1085, 48, '#0f172a', true)}
    </Svg>
  );
}
