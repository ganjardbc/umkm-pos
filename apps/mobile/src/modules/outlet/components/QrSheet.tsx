import { Directory } from 'expo-file-system';
import { useRef, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Sheet } from '../../../components/Sheet';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import { customerCatalogUrl, formatQrShareText } from '../helpers/qr';
import { QrPoster, type PosterHandle } from './QrPoster';

function base64ToBytes(base64: string): Uint8Array {
  // react-native-qrcode-svg may emit line breaks or a data URI prefix; atob rejects both.
  const clean = base64.replace(/^data:[^,]+,/, '').replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Mirrors the web's CustomerQrModal.vue.
export function QrSheet({
  outletId,
  outletName,
  guestSessionSecret,
  onClose,
}: {
  outletId: string;
  outletName: string;
  guestSessionSecret?: string | null;
  onClose: () => void;
}) {
  const posterRef = useRef<PosterHandle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const url = customerCatalogUrl(outletId, process.env.EXPO_PUBLIC_WEB_URL);

  // The user picks the folder, so no gallery permission or extra native module is needed.
  const downloadImage = async () => {
    setError('');
    setSaved('');
    setBusy(true);
    try {
      const handle = posterRef.current;
      if (!handle) throw new Error('QR belum siap.');
      const base64 = await new Promise<string>((resolve) => handle.toDataURL(resolve));
      const folder = await Directory.pickDirectoryAsync();
      const slug = outletName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      // The time keeps the name free: creating over an existing file fails.
      const file = folder.createFile(`qr-${slug}-${Date.now()}.png`, 'image/png');
      await file.write(base64ToBytes(base64));
      setSaved(`Poster tersimpan: ${decodeURIComponent(file.name)}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      // Closing the folder picker is not a failure.
      if (!/cancell?ed/i.test(message)) setError(message || 'Gagal menyimpan poster QR.');
    } finally {
      setBusy(false);
    }
  };

  const shareLink = () => {
    Share.share({
      title: `QR ${outletName}`,
      message: formatQrShareText(outletName, url, guestSessionSecret),
    }).catch(() => {});
  };

  return (
    <Sheet
      title="QR Code Outlet"
      subtitle={outletName}
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Bagikan" icon="share" variant="outline" disabled={busy} onPress={shareLink} style={styles.flexBtn} />
          <Button title={busy ? 'Menyimpan...' : 'Download'} icon="download" disabled={busy} onPress={downloadImage} style={styles.flexBtn} />
        </View>
      }
    >
      {!guestSessionSecret && (
        <AlertInfo
          severity="warn"
          icon="warning"
          description="Outlet ini belum memiliki kode rahasia. QR code dapat dipratinjau, namun pelanggan belum dapat masuk sebelum kode rahasia diatur."
        />
      )}

      <View style={styles.qrBox}>
        <Text style={styles.kicker}>SCAN UNTUK PESAN</Text>
        <Text style={common.title}>{outletName}</Text>
        <View style={styles.qrFrame}>
          <QRCode
            value={url}
            size={200}
            color="#111827"
            backgroundColor="#ffffff"
          />
        </View>
      </View>

      <View style={styles.infoBox}>
        <Text style={common.muted}>Scan URL</Text>
        <Text selectable style={common.message}>{url}</Text>
        <Text style={[common.muted, { marginTop: 6 }]}>Kode Rahasia</Text>
        <Text selectable style={styles.secret}>{guestSessionSecret || 'BELUM DIATUR'}</Text>
      </View>

      {/* Off screen: only the source of the downloaded image. */}
      <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <QrPoster ref={posterRef} name={outletName} url={url} secret={guestSessionSecret} />
      </View>

      {!!saved && <Text style={common.message}>{saved}</Text>}
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  offscreen: { position: 'absolute', left: -10000 },
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
  qrBox: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  kicker: { fontSize: font.caption, fontWeight: '700', letterSpacing: 2, color: colors.primary600 },
  qrFrame: {
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  infoBox: {
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
    gap: 2,
  },
  secret: { fontSize: font.lead, fontWeight: '700', color: colors.text, letterSpacing: 1 },
});
