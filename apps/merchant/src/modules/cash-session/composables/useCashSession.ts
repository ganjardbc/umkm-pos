import { computed, ref } from 'vue';
import * as api from '../services/api';

export interface CashSession {
  id: string;
  outlet_id: string;
  wallet: { id: string; name: string; type: string };
  status: 'open' | 'closed';
  opened_by: { id: string; name: string } | null;
  closed_by: { id: string; name: string } | null;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  closing_cash: number | null;
  expected_cash: number | null;
  expected_cash_live: number | null;
  cash_difference: number | null;
  closed_by_system: boolean;
  cash_entries: any[];
  total_cash_in: number;
  total_cash_out: number;
  total_transactions: number;
}

export interface Drawer {
  id: string;
  name: string;
  is_open: boolean;
  opened_by_name: string | null;
}

// The drawer this device sells from, remembered per outlet. Only asked when there is a choice.
const drawerKey = (outletId: string) => `APP_CASH_DRAWER_${outletId}`;

// Shared by every screen: the status of this device's drawer.
const loadedOutletId = ref('');
const session = ref<CashSession | null>(null);
const cashSessionRequired = ref(true);
const lastClosingCash = ref<number | null>(null);
const suggestedOpening = ref<number | null>(null);
const previousUncounted = ref(false);
const loadError = ref(false);
const drawers = ref<Drawer[]>([]);
const drawerId = ref('');

const isOpen = computed(() => session.value !== null);
const needsDrawer = computed(() => drawers.value.length > 1 && !drawerId.value);
// Never true while the status is unknown.
const canSell = computed(
  () =>
    Boolean(loadedOutletId.value) &&
    !loadError.value &&
    !needsDrawer.value &&
    (!cashSessionRequired.value || isOpen.value),
);

const load = async (outletId: string): Promise<void> => {
  if (!outletId) return;
  const saved = localStorage.getItem(drawerKey(outletId));
  const isStale = () => localStorage.getItem(drawerKey(outletId)) !== saved;
  try {
    const response = await api.getActiveCashSession(outletId, saved ? { params: { wallet_id: saved } } : {});
    // Another drawer was chosen meanwhile; its own load brings the status.
    if (isStale()) return;
    const data = response?.data?.data;
    drawers.value = data.drawers;
    drawerId.value = (data.drawers.length === 1 ? data.drawers[0].id : saved) || '';
    // Without a choice the API describes the main drawer, which may not be this device's.
    session.value = needsDrawer.value ? null : data.session;
    cashSessionRequired.value = data.cash_session_required;
    lastClosingCash.value = data.last_closing_cash;
    suggestedOpening.value = data.suggested_opening_cash;
    previousUncounted.value = data.previous_uncounted;
    loadError.value = false;
  } catch (error: any) {
    if (isStale()) return;
    if (saved && error?.response?.status === 400) {
      // The remembered drawer is no longer usable: ask again.
      localStorage.removeItem(drawerKey(outletId));
      return load(outletId);
    }
    console.error('Failed to load cash session:', error);
    session.value = null;
    cashSessionRequired.value = true;
    loadError.value = true;
  }
  loadedOutletId.value = outletId;
};

const refresh = () => load(loadedOutletId.value);

const chooseDrawer = async (id: string) => {
  localStorage.setItem(drawerKey(loadedOutletId.value), id);
  await refresh();
};

// Errors propagate to the dialog, which shows them and keeps the form open.
const open = async (outletId: string, openingCash: number) => {
  const response = await api.openCashSession({
    outlet_id: outletId,
    opening_cash: openingCash,
    wallet_id: drawerId.value || undefined,
  });
  await load(outletId);
  return response?.data?.data;
};

export const useCashSession = () => ({
  loadedOutletId,
  session,
  cashSessionRequired,
  lastClosingCash,
  suggestedOpening,
  previousUncounted,
  loadError,
  drawers,
  drawerId,
  needsDrawer,
  isOpen,
  canSell,
  load,
  refresh,
  chooseDrawer,
  open,
});
