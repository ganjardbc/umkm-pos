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

// Shared by every screen: one drawer status per app.
const loadedOutletId = ref('');
const session = ref<CashSession | null>(null);
const cashSessionRequired = ref(true);
const lastClosingCash = ref<number | null>(null);
const suggestedOpening = ref<number | null>(null);
const previousUncounted = ref(false);
const loadError = ref(false);

const isOpen = computed(() => session.value !== null);
// Never true while the status is unknown.
const canSell = computed(
  () => Boolean(loadedOutletId.value) && !loadError.value && (!cashSessionRequired.value || isOpen.value),
);

const load = async (outletId: string) => {
  if (!outletId) return;
  try {
    const response = await api.getActiveCashSession(outletId);
    const data = response?.data?.data;
    session.value = data.session;
    cashSessionRequired.value = data.cash_session_required;
    lastClosingCash.value = data.last_closing_cash;
    suggestedOpening.value = data.suggested_opening_cash;
    previousUncounted.value = data.previous_uncounted;
    loadError.value = false;
  } catch (error) {
    console.error('Failed to load cash session:', error);
    session.value = null;
    cashSessionRequired.value = true;
    loadError.value = true;
  }
  loadedOutletId.value = outletId;
};

const refresh = () => load(loadedOutletId.value);

// Errors propagate to the dialog, which shows them and keeps the form open.
const open = async (outletId: string, openingCash: number) => {
  const response = await api.openCashSession({ outlet_id: outletId, opening_cash: openingCash });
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
  isOpen,
  canSell,
  load,
  refresh,
  open,
});
