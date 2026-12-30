import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { api, ApiError, downloadBinary, type RequestOptions } from '../services/api';
import type { RegisterPayload } from '../modules/auth/helpers/register';
import { fromUserRole, toOutlets, type Outlet, type RbacEntry, type UserRoleRow } from './session';

// The tokens are secret (Keychain/Keystore). The rest is not, and can outgrow SecureStore.
const TOKEN_KEY = 'APP_TOKEN';
const REFRESH_KEY = 'APP_REFRESH_TOKEN';
const SESSION_KEY = 'APP_SESSION';

type Profile = { userId: string; userName: string; merchantName: string; outlets: Outlet[]; outletId: string | null };
type Session = Profile;
type Tokens = { access: string; refresh: string };
type TokenResponse = { access_token: string; refresh_token: string };

type LoginResponse = TokenResponse & {
  user: { id: string; name: string; merchant?: { name?: string } };
  rbac: RbacEntry[];
};

type Auth = {
  ready: boolean;
  session: Session | null;
  outlet: Outlet | null;
  notice: string;
  signIn(email: string, password: string): Promise<void>;
  register(payload: RegisterPayload): Promise<void>;
  signOut(): Promise<void>;
  /** Signs out and says why on the login screen. */
  endSession(notice: string): Promise<void>;
  selectOutlet(id: string): Promise<void>;
  renameMerchant(merchantName: string): Promise<void>;
  renameUser(userName: string): Promise<void>;
  /** Re-reads outlets and permissions, so role changes apply without signing in again. */
  refreshOutlets(): Promise<void>;
  request<T>(path: string, options?: RequestOptions): Promise<T>;
  download(path: string): Promise<ArrayBuffer>;
};

const AuthContext = createContext<Auth | null>(null);

export const useAuth = () => {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth outside AuthProvider');
  return auth;
};

const saveProfile = (profile: Session) =>
  AsyncStorage.setItem(SESSION_KEY, JSON.stringify(profile));

/** Outlet kept from an expired session, if this login may still use it. */
async function previousOutletId(userId: string, outlets: Outlet[]) {
  const stored = await AsyncStorage.getItem(SESSION_KEY).catch(() => null);
  if (!stored) return null;
  const previous = JSON.parse(stored) as Profile;
  const usable = previous.userId === userId && outlets.some((o) => o.id === previous.outletId);
  return usable ? previous.outletId : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState('');
  // Refs, not state: requests already in flight must see the newest tokens.
  const tokens = useRef<Tokens>({ access: '', refresh: '' });
  const renewing = useRef<Promise<void> | null>(null);

  const saveTokens = async (data: TokenResponse) => {
    tokens.current = { access: data.access_token, refresh: data.refresh_token };
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, data.access_token),
      SecureStore.setItemAsync(REFRESH_KEY, data.refresh_token),
    ]);
  };

  const dropTokens = () => {
    tokens.current = { access: '', refresh: '' };
    return Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(REFRESH_KEY)]);
  };

  useEffect(() => {
    (async () => {
      try {
        const access = await SecureStore.getItemAsync(TOKEN_KEY);
        const refresh = await SecureStore.getItemAsync(REFRESH_KEY);
        const profile = await AsyncStorage.getItem(SESSION_KEY);
        const stored = profile ? (JSON.parse(profile) as Profile) : null;
        if (access && stored?.userId) {
          tokens.current = { access, refresh: refresh ?? '' };
          setSession(stored);
        }
      } catch {
        // Unreadable storage: start signed out.
      }
      setReady(true);
    })();
  }, []);

  // Session expired: drop only the tokens, so the next login returns to the same outlet.
  const expire = async () => {
    setSession(null);
    await dropTokens();
  };

  const signOut = async () => {
    const refresh_token = tokens.current.refresh;
    // Not awaited: signing out must work offline too.
    if (refresh_token) api('/auth/logout', { method: 'POST', body: { refresh_token } }).catch(() => {});
    setSession(null);
    await Promise.all([dropTokens(), AsyncStorage.removeItem(SESSION_KEY)]);
  };

  const endSession = async (reason: string) => {
    setNotice(reason);
    await signOut();
  };

  const applyLogin = async (data: LoginResponse) => {
    const outlets = toOutlets(data.rbac);
    if (!outlets.length) throw new Error('Akun ini belum punya akses ke outlet mana pun.');
    const next: Session = {
      userId: data.user.id,
      userName: data.user.name,
      merchantName: data.user.merchant?.name ?? '',
      outlets,
      // Straight to work: the first outlet, unless an expired session was on another one.
      outletId: (await previousOutletId(data.user.id, outlets)) ?? outlets[0].id,
    };
    await saveTokens(data);
    await saveProfile(next);
    setNotice('');
    setSession(next);
  };

  const signIn = async (email: string, password: string) => {
    const data = await api<LoginResponse>('/auth/login', { method: 'POST', body: { email, password } });
    await applyLogin(data);
  };

  const register = async (payload: RegisterPayload) => {
    const data = await api<LoginResponse>('/auth/register', { method: 'POST', body: payload });
    await applyLogin(data);
  };

  const selectOutlet = async (id: string) => {
    if (!session) return;
    const next = { ...session, outletId: id };
    await saveProfile(next);
    setSession(next);
  };

  // One refresh at a time: the token rotates, and parallel requests expire together.
  const renew = () =>
    (renewing.current ??= (async () => {
      const refresh_token = tokens.current.refresh;
      try {
        if (!refresh_token) throw new ApiError('Sesi habis.', 401);
        const data = await api<TokenResponse>('/auth/refresh', { method: 'POST', body: { refresh_token } });
        // Signed out while waiting: do not bring the session back.
        if (tokens.current.refresh === refresh_token) await saveTokens(data);
      } catch (error) {
        // A network failure must not sign the cashier out; only a refusal does.
        if (error instanceof ApiError && error.status === 401) {
          setNotice('Sesi habis. Silakan masuk lagi.');
          await expire();
        }
        throw error;
      }
    })().finally(() => {
      renewing.current = null;
    }));

  const renameMerchant = async (merchantName: string) => {
    if (!session) return;
    const next = { ...session, merchantName };
    await saveProfile(next);
    setSession(next);
  };

  const renameUser = async (userName: string) => {
    if (!session) return;
    const next = { ...session, userName };
    await saveProfile(next);
    setSession(next);
  };

  const request = async <T,>(path: string, options: RequestOptions = {}) => {
    const send = () =>
      api<T>(path, { ...options, token: tokens.current.access, outletId: session?.outletId ?? undefined });
    const used = tokens.current.access;
    try {
      return await send();
    } catch (error) {
      if (!session || !(error instanceof ApiError) || error.status !== 401) throw error;
      // Safe to resend: the API refused the token before doing anything.
      if (tokens.current.access === used) await renew();
      // A second 401 is the endpoint's own answer.
      return send();
    }
  };

  const download = async (path: string) => {
    const send = () =>
      downloadBinary(path, { token: tokens.current.access, outletId: session?.outletId ?? undefined });
    const used = tokens.current.access;
    try {
      return await send();
    } catch (error) {
      if (!session || !(error instanceof ApiError) || error.status !== 401) throw error;
      if (tokens.current.access === used) await renew();
      return send();
    }
  };

  const refreshOutlets = async () => {
    if (!session) return;
    const { userId } = session;
    const rows = await request<UserRoleRow[]>(`/rbac/users/${userId}/roles`);
    const outlets = toOutlets(rows.map(fromUserRole));
    if (!outlets.length) {
      await endSession('Akun ini tidak lagi punya akses ke outlet mana pun.');
      return;
    }
    // The session may have changed while waiting: build on the newest one.
    setSession((current) => {
      if (current?.userId !== userId) return current;
      const kept = outlets.some((o) => o.id === current.outletId);
      const next = { ...current, outlets, outletId: kept ? current.outletId : outlets[0].id };
      saveProfile(next).catch(() => {});
      return next;
    });
  };

  const outlet = session?.outlets.find((o) => o.id === session.outletId) ?? null;

  return (
    <AuthContext.Provider
      value={{ ready, session, outlet, notice, signIn, register, signOut, endSession, selectOutlet, renameMerchant, renameUser, refreshOutlets, request, download }}
    >
      {children}
    </AuthContext.Provider>
  );
}
