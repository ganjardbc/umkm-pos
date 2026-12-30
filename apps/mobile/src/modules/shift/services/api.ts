import type { useAuth } from '../../../helpers/auth';

type Request = ReturnType<typeof useAuth>['request'];

/** Kas akhir of the outlet's latest closed shift, or null. Only a prefill, so failure is not an error. */
export async function lastClosingCash(request: Request, outletId: string) {
  const recent = await request<{ data: { status: string; closing_cash?: string | number | null }[] }>(
    `/shifts?outlet_id=${outletId}&page=1&limit=3`,
  ).catch(() => null);
  const last = recent?.data.find((s) => s.status === 'closed' && s.closing_cash != null);
  return last ? Number(last.closing_cash) : null;
}
