import type { Money } from './summary.ts';

export type Drawer = { id: string; name: string; is_open: boolean; opened_by_name: string | null };

export type Session = {
  id: string;
  status: 'open' | 'closed';
  wallet?: { id: string; name: string } | null;
  opened_by?: { name?: string } | null;
  closed_by?: { name?: string } | null;
  opened_at: string;
  closed_at?: string | null;
  closed_by_system?: boolean;
  opening_cash: Money;
  closing_cash: Money;
  expected_cash: Money;
  cash_difference: Money;
  expected_cash_live?: Money;
  total_cash_in?: Money;
  total_cash_out?: Money;
  total_transactions?: number;
};

export type Active = {
  cash_session_required: boolean;
  drawers: Drawer[];
  session: Session | null;
  suggested_opening_cash: number | null;
  previous_uncounted: boolean;
};

/** With more than one drawer this device must pick one before it sells or counts. */
export function drawerState(active: Active, saved: string) {
  const { drawers } = active;
  const drawerId = drawers.length === 1 ? drawers[0].id : drawers.some((d) => d.id === saved) ? saved : '';
  const needsDrawer = drawers.length > 1 && !drawerId;
  // Without a pick the API answers for the main drawer, which is not this device's.
  const session = needsDrawer ? null : active.session;
  const required = active.cash_session_required;
  return {
    required,
    drawers,
    drawerId,
    needsDrawer,
    session,
    suggested: needsDrawer ? null : active.suggested_opening_cash,
    previousUncounted: !needsDrawer && active.previous_uncounted,
    canSell: !needsDrawer && (!required || !!session),
  };
}

export type DrawerState = ReturnType<typeof drawerState>;
