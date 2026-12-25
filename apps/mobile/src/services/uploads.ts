import type { useAuth } from '../helpers/auth';
import { imageProblem } from '../helpers/image';

type Request = ReturnType<typeof useAuth>['request'];

/** Square image from the photo library, uploaded. Returns the upload id, or null if cancelled. */
export async function pickAndUpload(request: Request, onPicked: () => void) {
  // Loaded on use: a build made before these modules were added must still open.
  const [picker, { File }] = await Promise.all([import('expo-image-picker'), import('expo-file-system')]).catch(() => {
    throw new Error('Pasang versi aplikasi terbaru untuk mengganti gambar.');
  });
  const result = await picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
  if (result.canceled) return null;
  const { uri, mimeType, fileName, fileSize } = result.assets[0];
  const problem = imageProblem(mimeType, fileSize);
  if (problem) throw new Error(problem);
  onPicked();

  const form = new FormData();
  // expo/fetch (the global fetch) takes a part with bytes(), not React Native's { uri }.
  form.append('file', {
    name: fileName ?? uri.split('/').pop(),
    type: mimeType,
    bytes: () => new File(uri).bytes(),
  } as unknown as Blob);
  const upload = await request<{ id: string }>('/uploads', { method: 'POST', body: form });
  return upload.id;
}
