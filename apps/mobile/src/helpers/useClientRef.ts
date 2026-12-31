import { useRef } from 'react';

import { uuid } from '../modules/cashier/helpers/cart';
import { lostAnswer } from '../services/api';

/** Gives a request its client_ref: sending the same body again keeps it (recorded once), a changed body gets a new one. */
export function useClientRef() {
  const last = useRef({ body: '', ref: '' });
  return (body: unknown) => {
    const key = JSON.stringify(body);
    if (last.current.body !== key) last.current = { body: key, ref: uuid() };
    return last.current.ref;
  };
}

/** Error text of a request sent with a client_ref, where trying again is safe. */
export const retryMessage = (e: unknown) => {
  const message = e instanceof Error ? e.message : String(e);
  return lostAnswer(e) ? `${message} Coba simpan lagi; catatan tidak akan dobel.` : message;
};
