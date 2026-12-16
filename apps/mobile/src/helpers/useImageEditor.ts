import { useState } from 'react';
import { Alert } from 'react-native';

import { pickAndUpload } from '../services/uploads';
import { useAuth } from './auth';

/** Change or remove a logo or photo. `path` is the API's attach/detach endpoint. */
export function useImageEditor(path: string, onChanged: () => void) {
  const { request } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    setError('');
    try {
      if (await action()) onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const replace = () =>
    run(async () => {
      const upload_id = await pickAndUpload(request);
      if (!upload_id) return false;
      await request(path, { method: 'PATCH', body: { upload_id } });
      return true;
    });

  const remove = () => run(async () => (await request(path, { method: 'DELETE' }), true));

  const edit = (title: string, hasImage: boolean) =>
    Alert.alert(title, undefined, [
      { text: 'Pilih dari Galeri', onPress: replace },
      ...(hasImage ? [{ text: 'Hapus', style: 'destructive' as const, onPress: remove }] : []),
      { text: 'Batal', style: 'cancel' },
    ]);

  return { edit, busy, error };
}
