import type { useAuth } from '../../../helpers/auth';

export type Merchant = {
  id: string;
  name: string;
  slug: string;
  phone?: string | null;
  address?: string | null;
  logo?: string | null;
  created_at: string;
  updated_at: string;
};

type Request = ReturnType<typeof useAuth>['request'];

/** The caller's own merchant: the id comes from the profile, the API rejects any other. */
export async function getOwnMerchant(request: Request) {
  const { merchants } = await request<{ merchants: { id: string } }>('/auth/profile');
  return request<Merchant>(`/merchants/${merchants.id}`);
}
