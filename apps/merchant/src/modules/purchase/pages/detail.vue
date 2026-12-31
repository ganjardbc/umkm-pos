<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="flex-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
        {{ purchase ? purchase.supplier?.name || 'Tanpa supplier' : 'Pembelian' }}
      </h1>
    </div>

    <UiLoading v-if="loading" message="Memuat pembelian..." />

    <template v-else-if="purchase">
      <Message v-if="costKept.length" severity="warn" :closable="false">
        Harga modal {{ costKept.join(', ') }} sudah berubah sejak pembelian ini, jadi dibiarkan. Periksa di halaman
        produk.
      </Message>

      <UiCard>
        <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <div class="text-xs text-gray-500 dark:text-gray-400">
              {{ purchase.debt > 0 ? 'Sisa utang' : 'Total' }}
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-2xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">
                {{ formatCash(purchase.debt > 0 ? purchase.debt : purchase.total) }}
              </span>
              <Tag v-bind="statusTag(purchase)" />
            </div>
            <div v-if="purchase.debt > 0" class="text-xs text-gray-500 dark:text-gray-400">
              dari total {{ formatCash(purchase.total)
              }}<template v-if="purchase.due_on"> · jatuh tempo {{ formatDate(purchase.due_on) }}</template>
            </div>
          </div>
          <div v-if="purchase.status !== 'cancelled'" class="flex gap-2 shrink-0">
            <Button v-if="canPay && purchase.debt > 0" label="Bayar" class="flex-1" @click="showPay = true" />
            <Button
              v-if="canManage"
              label="Ubah"
              severity="secondary"
              variant="outlined"
              class="flex-1"
              @click="showEdit = true"
            />
            <Button
              v-if="canManage"
              label="Batalkan"
              severity="danger"
              variant="outlined"
              class="flex-1"
              @click="showCancel = true"
            />
          </div>
        </div>
        <dl class="grid gap-x-6 gap-y-1 sm:grid-cols-2 text-sm">
          <div v-for="[label, value] in facts" :key="label" class="flex gap-2 min-w-0">
            <dt class="shrink-0 text-gray-500 dark:text-gray-400">{{ label }}</dt>
            <dd class="min-w-0 break-words text-gray-900 dark:text-gray-50">{{ value }}</dd>
          </div>
        </dl>
      </UiCard>

      <UiCard>
        <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">Barang</h2>
        <ul class="divide-y divide-gray-100 dark:divide-gray-700">
          <li v-for="item in purchase.items" :key="item.id" class="flex items-start justify-between gap-3 py-2.5 last:pb-0">
            <div class="min-w-0">
              <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">{{ item.product_name }}</div>
              <div class="text-xs text-gray-500 dark:text-gray-400">
                {{ item.qty }} × {{ formatCash(item.subtotal / item.qty) }}
              </div>
              <div v-if="item.cost_before !== item.cost_after" class="text-xs text-gray-500 dark:text-gray-400">
                Modal {{ formatCash(item.cost_before) }} → {{ formatCash(item.cost_after) }}
              </div>
            </div>
            <div class="shrink-0 text-sm font-bold tabular-nums text-gray-900 dark:text-gray-50">
              {{ formatCash(item.subtotal) }}
            </div>
          </li>
        </ul>
      </UiCard>

      <UiCard>
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">Pembayaran</h2>
          <Button
            v-if="unlinked.length && purchase.debt > 0"
            label="Hubungkan catatan"
            icon="pi pi-link"
            severity="secondary"
            variant="text"
            size="small"
            @click="showLink = true"
          />
        </div>
        <p v-if="!purchase.payments.length" class="text-sm text-gray-500 dark:text-gray-400">Belum ada pembayaran.</p>
        <ul v-else class="divide-y divide-gray-100 dark:divide-gray-700">
          <li
            v-for="payment in purchase.payments"
            :key="payment.entry_id"
            class="flex items-start justify-between gap-3 py-2.5 last:pb-0"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-sm font-semibold text-gray-900 dark:text-gray-50">{{ payment.wallet_name }}</span>
                <Tag v-if="payment.is_reversed" value="Dikoreksi" severity="secondary" />
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400">{{ formatDateTime(payment.occurred_at) }}</div>
            </div>
            <div
              class="shrink-0 text-sm font-bold tabular-nums"
              :class="payment.is_reversed ? 'line-through text-gray-400' : 'text-gray-900 dark:text-gray-50'"
            >
              {{ formatCash(payment.amount) }}
            </div>
          </li>
        </ul>
      </UiCard>

      <PayDialog v-model:visible="showPay" :purchase="purchase" @saved="onChanged" />
      <LinkSpendingDialog
        v-model:visible="showLink"
        :purchase="purchase"
        :entries="unlinked"
        @saved="onChanged"
      />
      <EditDialog v-model:visible="showEdit" :purchase="purchase" @saved="onCorrected" />
      <CancelDialog v-model:visible="showCancel" :purchase="purchase" @cancelled="onCorrected" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { formatDate, formatDateTime, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { CREATE as WALLET_CREATE } from '@/modules/wallet/services/rbac.ts';
import { getPurchase, getUnlinkedSpending, type PurchaseDetail, type Spending } from '@/modules/purchase/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';
import { CREATE, MANAGE } from '@/modules/purchase/services/rbac.ts';
import { statusTag } from '@/modules/purchase/services/status.ts';
import PayDialog from '@/modules/purchase/components/PayDialog.vue';
import LinkSpendingDialog from '@/modules/purchase/components/LinkSpendingDialog.vue';
import EditDialog from '@/modules/purchase/components/EditDialog.vue';
import CancelDialog from '@/modules/purchase/components/CancelDialog.vue';

const route = useRoute();
const router = useRouter();
const canCreate = isHasPermission(CREATE);
const canPay = canCreate && isHasPermission(WALLET_CREATE);
const canManage = isHasPermission(MANAGE);

const loading = ref(true);
const purchase = ref<PurchaseDetail | null>(null);
const costKept = ref<string[]>([]);
const showPay = ref(false);
const showCancel = ref(false);
const showEdit = ref(false);
const showLink = ref(false);

// Spending since the purchase that may have paid it, e.g. a cashier paying the supplier from the drawer.
const unlinked = ref<Spending[]>([]);
const loadUnlinked = async () => {
  const p = purchase.value;
  if (!p || !canCreate || p.debt <= 0) return;
  try {
    unlinked.value = await getUnlinkedSpending({ outlet_id: p.outlet.id, date_from: p.purchased_on });
  } catch {
    // Only the shortcut to link spending is missing.
    unlinked.value = [];
  }
};

const facts = computed(() => {
  const p = purchase.value;
  if (!p) return [];
  return [
    ['Tanggal', formatDate(p.purchased_on)],
    ['Outlet', p.outlet.name],
    ['No. nota', p.invoice_no],
    ['Telepon', p.supplier?.phone],
    ['Catatan', p.note],
    ['Alasan batal', p.cancel_reason],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
});

const onChanged = (changed: PurchaseDetail) => {
  purchase.value = changed;
  loadUnlinked();
};

const onCorrected = (corrected: PurchaseDetail, kept: string[]) => {
  onChanged(corrected);
  costKept.value = kept;
};

onMounted(async () => {
  try {
    purchase.value = await getPurchase(String(route.params.id));
    loadUnlinked();
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Pembelian gagal dimuat' });
    router.replace({ name: PREFIX_ROUTE_NAME });
  } finally {
    loading.value = false;
  }
});
</script>
