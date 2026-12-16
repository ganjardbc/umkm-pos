// EXPO_PUBLIC_API_URL is inlined by Metro. A phone cannot reach the computer through localhost.
const BASE_URL = `${process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'}/api/v1`;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** No usable answer: a write may or may not have been applied. */
export const lostAnswer = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);

export type RequestOptions = { method?: string; body?: unknown; token?: string; outletId?: string };

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, outletId } = options;
  // fetch sets the multipart boundary itself.
  const form = body instanceof FormData;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(!form && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(outletId && { 'X-Outlet-Id': outletId }),
      },
      body: form ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success) {
      throw new ApiError(json?.message ?? `Server menolak (${response.status}).`, response.status);
    }
    return json.data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Tidak bisa terhubung ke server. Cek koneksi.', 0);
  } finally {
    clearTimeout(timeout);
  }
}
