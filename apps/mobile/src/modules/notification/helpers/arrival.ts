type Latest = { created_at: string; is_read: boolean } | undefined;

/**
 * Compares the newest notification with the last one seen (`null` before the first poll).
 * Timestamps, not the unread count: reading one elsewhere would hide a new arrival.
 */
export function checkArrival(seen: string | null, latest: Latest) {
  const at = latest?.created_at ?? '';
  return {
    seen: seen !== null && seen > at ? seen : at,
    arrived: seen !== null && at > seen && !latest?.is_read,
  };
}
