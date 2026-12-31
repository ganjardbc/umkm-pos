import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';

import { clearSession, getRefreshToken, getToken, isLogin, setTokens } from '../auth';

export interface CreateApiClientOptions {
  baseURL?: string;
  /**
   * Last chance to mutate an outgoing request after the bearer token is
   * attached — e.g. the merchant app adds its active-outlet header here.
   */
  onRequest?: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig;
  /** Where to send the user once an expired session is confirmed. */
  loginPath: string;
  expiredMessage?: string;
}

/** A 401 from these is about what was submitted, not about the session. */
const NO_REFRESH = /\/auth\/(login|register|refresh|logout)/;

/** One refresh at a time: parallel requests that expired together share it. */
let refreshing: Promise<void> | null = null;

const refreshTokens = (baseURL: string) => {
  refreshing ??= (async () => {
    const refresh_token = getRefreshToken();
    // Plain axios: no interceptors, so a refused refresh cannot recurse.
    const { data } = await axios.post(`${baseURL}/api/v1/auth/refresh`, { refresh_token });
    // Signed out (or in again) while waiting: leave the newer state alone.
    if (getRefreshToken() === refresh_token) setTokens(data.data);
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
};

export const createApiClient = ({
  baseURL = '',
  onRequest,
  loginPath,
  expiredMessage = 'Session has expired. Please log in again.',
}: CreateApiClientOptions): AxiosInstance => {
  // The refresh URL is concatenated by hand: a trailing slash would make it `//api`, a 404.
  baseURL = baseURL.replace(/\/+$/, '');
  const api = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  api.interceptors.request.use(
    (config) => {
      const token = getToken();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return onRequest ? onRequest(config) : config;
    },
    (error) => Promise.reject(error),
  );

  const expire = () => {
    if (isLogin() && window.confirm(expiredMessage)) {
      clearSession();
      window.location.href = loginPath;
    }
  };

  // On 401 the access token has usually just expired: refresh and retry once.
  // Only when the session itself is gone is the user asked to sign in again.
  api.interceptors.response.use(
    (response) => response,
    async (error) => {
      const config = error.config;
      if (error.response?.status !== 401 || !isLogin() || NO_REFRESH.test(config?.url ?? '')) {
        return Promise.reject(error);
      }
      // A second 401 after a refresh is the endpoint's own answer.
      if (config._retried) return Promise.reject(error);
      if (!getRefreshToken()) {
        expire();
        return Promise.reject(error);
      }
      // Another tab may have refreshed already; then the newer token just works.
      if (config.headers.Authorization === `Bearer ${getToken()}`) {
        try {
          await refreshTokens(baseURL);
        } catch (refreshError) {
          // A network failure must not sign anyone out.
          if ((refreshError as { response?: { status?: number } }).response?.status === 401) expire();
          return Promise.reject(error);
        }
      }
      config._retried = true;
      return api(config);
    },
  );

  return api;
};

/**
 * Package-level services (uploads, etc.) need an axios instance, but the
 * instance is configured by the app. The app registers it once at startup.
 */
let apiClient: AxiosInstance | null = null;

export const setApiClient = (client: AxiosInstance) => {
  apiClient = client;
};

/** Revoke the refresh token (without waiting for it) and clear the session. */
export const logout = () => {
  const refresh_token = getRefreshToken();
  if (refresh_token) apiClient?.post('/api/v1/auth/logout', { refresh_token }).catch(() => {});
  clearSession();
};

export const getApiClient = (): AxiosInstance => {
  if (!apiClient) {
    throw new Error(
      '@umkm-pos/ui: no API client registered. Call setApiClient() during app startup.',
    );
  }
  return apiClient;
};

export type { AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig };
