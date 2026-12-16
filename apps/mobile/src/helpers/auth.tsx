import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { api, ApiError, type RequestOptions } from '../services/api';
import { toOutlets, type Outlet, type RbacEntry } from './session';

// The token is secret (Keychain/Keystore). The rest is not, and can outgrow SecureStore.
const TOKEN_KEY = 'APP_TOKEN';
const SESSION_KEY = 'APP_SESSION';

type Profile = { userId: string; userName: string; merchantName: string; outlets: Outlet[]; outletId: string | null };
type Session = Profile & { token: string };

type LoginResponse = {
  access_token: string;
  user: { id: string; name: string; merchant?: { name?: string } };
  rbac: RbacEntry[];
};

type Auth = {
  ready: boolean;
  session: Session | null;
  outlet: Outlet | null;
  notice: string;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  selectOutlet(id: string): Promise<void>;
  renameMerchant(merchantName: string): Promise<void>;
  renameUser(userName: string): Promise<void>;
  request<T>(path: string, options?: RequestOptions): Promise<T>;
};

const AuthContext = createContext<Auth | null>(null);

export const useAuth = () => {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth outside AuthProvider');
  return auth;
};

const saveProfile = ({ token: _token, ...profile }: Session) =>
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

  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        const profile = await AsyncStorage.getItem(SESSION_KEY);
        const stored = profile ? (JSON.parse(profile) as Profile) : null;
        if (token && stored?.userId) setSession({ token, ...stored });
      } catch {
        // Unreadable storage: start signed out.
      }
      setReady(true);
    })();
  }, []);

  // Session expired: drop only the token, so the next login returns to the same outlet.
  const expire = async () => {
    setSession(null);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  };

  const signOut = async () => {
    setSession(null);
    await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), AsyncStorage.removeItem(SESSION_KEY)]);
  };

  const signIn = async (email: string, password: string) => {
    const data = await api<LoginResponse>('/auth/login', { method: 'POST', body: { email, password } });
    const outlets = toOutlets(data.rbac);
    if (!outlets.length) throw new Error('Akun ini belum punya akses ke outlet mana pun.');
    const next: Session = {
      token: data.access_token,
      userId: data.user.id,
      userName: data.user.name,
      merchantName: data.user.merchant?.name ?? '',
      outlets,
      // Straight to work: the first outlet, unless an expired session was on another one.
      outletId: (await previousOutletId(data.user.id, outlets)) ?? outlets[0].id,
    };
    await SecureStore.setItemAsync(TOKEN_KEY, next.token);
    await saveProfile(next);
    setNotice('');
    setSession(next);
  };

  const selectOutlet = async (id: string) => {
    if (!session) return;
    const next = { ...session, outletId: id };
    await saveProfile(next);
    setSession(next);
  };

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
    try {
      return await api<T>(path, {
        ...options,
        token: session?.token,
        outletId: session?.outletId ?? undefined,
      });
    } catch (error) {
      if (session && error instanceof ApiError && error.status === 401) {
        setNotice('Sesi habis. Silakan masuk lagi.');
        await expire();
      }
      throw error;
    }
  };

  const outlet = session?.outlets.find((o) => o.id === session.outletId) ?? null;

  return (
    <AuthContext.Provider
      value={{ ready, session, outlet, notice, signIn, signOut, selectOutlet, renameMerchant, renameUser, request }}
    >
      {children}
    </AuthContext.Provider>
  );
}
