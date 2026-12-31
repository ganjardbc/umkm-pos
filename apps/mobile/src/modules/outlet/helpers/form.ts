export type OutletValues = {
  name: string;
  location: string;
  guest_session_secret: string;
  is_active: boolean;
  cash_session_required: boolean;
  order_tracking_enabled: boolean;
  /** null = no limit. 0 is a real limit: no cash out at all. */
  cash_out_daily_limit: number | null;
  auto_close_time: string;
};

export const outletError = (v: OutletValues) =>
  v.auto_close_time.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.auto_close_time.trim()) ? 'Jam tutup otomatis harus HH:mm, mis. 23:00.' : '';

/** Blank clears a setting on edit (null); on create the field is left out. */
export function outletBody(v: OutletValues, editing: boolean) {
  const blank = editing ? null : undefined;
  return {
    name: v.name.trim(),
    location: v.location.trim(),
    guest_session_secret: v.guest_session_secret.trim() || (editing ? '' : undefined),
    is_active: v.is_active,
    cash_session_required: v.cash_session_required,
    order_tracking_enabled: v.order_tracking_enabled,
    cash_out_daily_limit: v.cash_out_daily_limit ?? blank,
    auto_close_time: v.auto_close_time.trim() || blank,
  };
}
