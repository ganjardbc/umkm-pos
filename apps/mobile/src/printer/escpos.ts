// Ported from apps/merchant/src/modules/transaction/utils/bluetoothPrinter.ts (test page only).
const ESC = 0x1b;
const GS = 0x1d;

const ascii = (s: string): number[] =>
  Array.from(
    s
      .normalize('NFD')
      .replace(/ /g, ' ')
      .replace(/[^\x20-\x7e\n]/g, ''),
    (c) => c.charCodeAt(0),
  );

const line = (s: string) => [...ascii(s), 0x0a];
const center = [ESC, 0x61, 1];
const left = [ESC, 0x61, 0];
const bold = (on: boolean) => [ESC, 0x45, on ? 1 : 0];
const doubleSize = (on: boolean) => [GS, 0x21, on ? 0x11 : 0];
const feed = (lines: number) => [ESC, 0x64, lines];

export function testReceipt(date: string, columns = 32): number[] {
  const rule = line('-'.repeat(columns));
  return [
    ESC, 0x40,
    ...center, ...bold(true), ...doubleSize(true), ...line('INSELL'), ...doubleSize(false),
    ...bold(false), ...line('Uji Printer Bluetooth'), ...rule,
    ...left, ...line('Status: Terhubung'), ...line(`Tanggal: ${date}`), ...rule,
    ...center, ...bold(true), ...line('BERHASIL!'), ...bold(false),
    ...feed(4),
  ];
}
