import { useState } from 'react';

import { showActions } from '../components/ConfirmDialog';
import { lostAnswer } from '../services/api';
import { pickAndUpload } from '../services/uploads';
import { useAuth } from './auth';

/** Change or remove a logo or photo. `path` is the API's attach/detach endpoint. */
export function useImageEditor(path: string, onChanged: () => void) {
  const { request } = useAuth();
  const [busy, setBusy] = useState(false);
  // Narrower than busy: the popup would cover the photo library.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<(() => void) | null>(null);

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    setError('');
    setRetry(null);
    try {
      if (await action()) onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      // Attaching and removing are safe to repeat.
      if (lostAnswer(e)) setRetry(() => () => run(action));
    }
    setBusy(false);
    setSaving(false);
  };

  const replace = () => {
    // Kept for the retry, so the same picture is not picked and uploaded twice.
    let upload_id: string | null = null;
    return run(async () => {
      setSaving(!!upload_id);
      upload_id ??= await pickAndUpload(request, () => setSaving(true));
      if (!upload_id) return false;
      await request(path, { method: 'PATCH', body: { upload_id } });
      return true;
    });
  };

  const remove = () =>
    run(async () => {
      setSaving(true);
      await request(path, { method: 'DELETE' });
      return true;
    });

  const edit = (title: string, hasImage: boolean) =>
    showActions({
      title,
      options: [
        { label: 'Pilih dari Galeri', icon: 'camera', onPress: replace },
        ...(hasImage ? [{ label: 'Hapus', tone: 'danger' as const, icon: 'times' as const, onPress: remove }] : []),
      ],
    });

  return { edit, busy, saving, error, retry };
}
