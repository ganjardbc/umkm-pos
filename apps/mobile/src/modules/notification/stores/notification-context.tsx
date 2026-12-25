import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Vibration } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { checkArrival } from '../helpers/arrival';
import { getNotifications } from '../services/api';
import { READ } from '../services/rbac';

const POLL_MS = 30000;

const NotificationContext = createContext({ unread: 0, refresh: () => {} });

export const useNotifications = () => useContext(NotificationContext);

/** Unread count of the active outlet, shared by the header bell and the list page. */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const { session, outlet, request } = useAuth();
  const [unread, setUnread] = useState(0);
  const latest = useRef(0);
  const seen = useRef<string | null>(null);
  const allowed = !!outlet?.permissions.includes(READ);

  const refresh = () => {
    if (!allowed) return;
    const id = ++latest.current;
    // limit=1: only the count and the newest one are needed. A failed poll keeps the last count.
    getNotifications(request, 1, 1)
      .then(({ data, meta }) => {
        if (id !== latest.current) return;
        setUnread(meta.unreadCount);
        const next = checkArrival(seen.current, data[0]);
        seen.current = next.seen;
        // Two buzzes. iOS fixes the length; the numbers are the gaps there.
        if (next.arrived) Vibration.vibrate([0, 400, 200, 400]);
      })
      .catch(() => {});
  };

  useEffect(() => {
    setUnread(0);
    seen.current = null;
    refresh();
    const timer = setInterval(() => AppState.currentState === 'active' && refresh(), POLL_MS);
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      // Drops the answer of a request still running for the previous outlet.
      latest.current++;
      clearInterval(timer);
      subscription.remove();
    };
  }, [session?.userId, outlet?.id]);

  return <NotificationContext.Provider value={{ unread, refresh }}>{children}</NotificationContext.Provider>;
}
