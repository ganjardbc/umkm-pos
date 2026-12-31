import type { useAuth } from '../../../helpers/auth';

export type Notification = {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  type?: string | null;
  outlet_id?: string | null;
  ref_type?: string | null;
  ref_id?: string | null;
  created_at: string;
};

type Request = ReturnType<typeof useAuth>['request'];

export const getNotifications = (request: Request, page: number, limit: number, unreadOnly = false) =>
  request<{ data: Notification[]; meta: { unreadCount: number } }>(
    `/notification?page=${page}&limit=${limit}${unreadOnly ? '&unread=true' : ''}`,
  );

export const markRead = (request: Request, id: string) => request(`/notification/${id}/read`, { method: 'PATCH' });

export const markAllRead = (request: Request) => request('/notification/read-all', { method: 'PATCH' });
