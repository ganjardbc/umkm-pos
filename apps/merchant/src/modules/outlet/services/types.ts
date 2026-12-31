export interface FormCreate {
  slug: string;
  name: string;
  location: string;
  guest_session_secret?: string;
  logo?: string;
  is_active: boolean;
  order_tracking_enabled?: boolean;
};

export interface FormEdit {
  name: string;
  location: string;
  guest_session_secret?: string;
  is_active: boolean;
  order_tracking_enabled?: boolean;
  cash_session_required: boolean;
  cash_out_daily_limit?: number | null;
  auto_close_time?: string | null;
};
