import { useState } from 'react';
import { Alert } from 'react-native';

import { ApiError } from '../services/api';
import { useAuth } from './auth';

/** Confirm, then DELETE `path`. Deleting twice is harmless, so a failure is just shown and may be repeated. */
export function useDelete(onDeleted: () => void) {
  const { request } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  /** `refused` replaces the server's message when the API cannot say why (a 500). */
  const remove = (path: string, title: string, message: string, refused?: string, options: { body?: unknown; action?: string } = {}) =>
    Alert.alert(title, message, [
      { text: 'Batal', style: 'cancel' },
      {
        text: options.action ?? 'Hapus',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          setError('');
          try {
            await request(path, { method: 'DELETE', body: options.body });
            onDeleted();
          } catch (e) {
            setError(refused && e instanceof ApiError && e.status === 500 ? refused : e instanceof Error ? e.message : String(e));
          }
          setDeleting(false);
        },
      },
    ]);

  return { remove, deleting, error };
}
