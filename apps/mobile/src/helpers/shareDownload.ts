import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Downloads an export and opens the share sheet. `download` comes from useAuth. */
export async function shareDownload(
  download: (path: string) => Promise<ArrayBuffer>,
  file: { path: string; filename: string; title: string; mimeType?: string },
) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Perangkat ini tidak mendukung berbagi file.');
  const buffer = await download(file.path);
  const saved = new File(Paths.cache, file.filename);
  if (saved.exists) saved.delete();
  saved.create();
  await saved.write(new Uint8Array(buffer));
  await Sharing.shareAsync(saved.uri, { mimeType: file.mimeType ?? XLSX_MIME, dialogTitle: file.title });
}
