import { PermissionsAndroid, Platform } from 'react-native';
import BleManager, { type Peripheral } from 'react-native-ble-manager';

export type Printer = { id: string; name: string };
type Target = { printer: Printer; id: string; service: string; characteristic: string; noResponse: boolean };

let target: Target | null = null;

// Known printer services, in order of preference (same list as the web printer code).
const PRINTER_SERVICES = ['ffe0', '18f0', '49535343-fe7d-4158-9337-136a15203892', '1101'];
// Generic Access/Attribute: writing there "succeeds" without printing and may rename the device.
const SYSTEM_SERVICES = ['1800', '1801'];

// Platforms report UUIDs as short or full 128-bit, in either case.
const shortUuid = (uuid: string) =>
  uuid.toLowerCase().replace(/^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/, '$1');

async function ensureReady() {
  if (Platform.OS === 'android') {
    const { PERMISSIONS, RESULTS } = PermissionsAndroid;
    const wanted =
      Number(Platform.Version) >= 31
        ? [PERMISSIONS.BLUETOOTH_SCAN, PERMISSIONS.BLUETOOTH_CONNECT, PERMISSIONS.ACCESS_FINE_LOCATION]
        : [PERMISSIONS.ACCESS_FINE_LOCATION];
    const result = await PermissionsAndroid.requestMultiple(wanted);
    if (wanted.some((p) => result[p] !== RESULTS.GRANTED)) {
      throw new Error('Izin Bluetooth ditolak. Aktifkan di pengaturan aplikasi.');
    }
  }
  await BleManager.start({ showAlert: false });
  if ((await BleManager.checkState()) !== 'on') {
    throw new Error('Nyalakan Bluetooth, lalu coba lagi.');
  }
}

/** Scans for 6 seconds and reports each named device once. */
export async function scanPrinters(onFound: (printer: Printer) => void): Promise<void> {
  await ensureReady();
  const found = BleManager.onDiscoverPeripheral((p: Peripheral) => {
    const name = p.name ?? p.advertising?.localName;
    if (name) onFound({ id: p.id, name });
  });
  let stopped: { remove(): void } | undefined;
  try {
    const done = new Promise<void>((resolve) => {
      stopped = BleManager.onStopScan(() => resolve());
    });
    await BleManager.scan({ seconds: 6 });
    await done;
  } finally {
    found.remove();
    stopped?.remove();
  }
}

export async function connectPrinter(printer: Printer): Promise<void> {
  const { id } = printer;
  target = null;
  await BleManager.connect(id);
  const info = await BleManager.retrieveServices(id);
  const candidates = (info.characteristics ?? []).filter(
    (c) =>
      (c.properties.Write || c.properties.WriteWithoutResponse) &&
      !SYSTEM_SERVICES.includes(shortUuid(c.service)),
  );
  const rank = (service: string) => {
    const index = PRINTER_SERVICES.indexOf(shortUuid(service));
    return index < 0 ? PRINTER_SERVICES.length : index;
  };
  const [writable] = candidates.sort((a, b) => rank(a.service) - rank(b.service));
  if (!writable) {
    await BleManager.disconnect(id);
    throw new Error('Perangkat ini tidak bisa ditulisi. Mungkin bukan printer.');
  }
  target = {
    printer,
    id,
    service: writable.service,
    characteristic: writable.characteristic,
    noResponse: Boolean(writable.properties.WriteWithoutResponse),
  };
}

export const isPrinterConnected = () => target !== null;
export const connectedPrinter = () => target?.printer ?? null;

export async function print(bytes: number[]): Promise<void> {
  if (!target) throw new Error('Printer tidak terhubung.');
  const { id, service, characteristic, noResponse } = target;
  // 20 bytes per packet and 15 ms between them, same as the web printer code.
  if (noResponse) {
    await BleManager.writeWithoutResponse(id, service, characteristic, bytes, 20, 15);
  } else {
    await BleManager.write(id, service, characteristic, bytes, 20);
  }
}
