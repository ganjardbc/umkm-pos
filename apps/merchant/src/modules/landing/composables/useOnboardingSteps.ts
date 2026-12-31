import { computed, onMounted, ref } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { getListProduct } from '@/modules/product-lists/services/api.ts';
import { CREATE as PRODUCT_CREATE, READ as PRODUCT_READ } from '@/modules/product-lists/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_PRODUCT } from '@/modules/product-lists/services/constants.ts';
import { getListUser } from '@/modules/user/services/api.ts';
import { CREATE as USER_CREATE } from '@/modules/user/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_USER } from '@/modules/user/services/constants.ts';
import { getListTransaction } from '@/modules/transaction/services/api.ts';
import { CREATE as TRANSACTION_CREATE } from '@/modules/cashier/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_CASHIER } from '@/modules/cashier/services/constants.ts';

// Only steps the signed-in role can perform are listed, each marked done from live counts.
export function useOnboardingSteps() {
  const outlet = getOutlet();

  // Until a count arrives (or if it fails) the step shows as not done.
  const counts = ref<{ products?: number; users?: number; sales?: number }>({});

  const steps = computed(() =>
    [
      {
        done: (counts.value.products ?? 0) > 0,
        show: isHasPermission(PRODUCT_CREATE),
        title: 'Tambah produk pertama',
        action: 'Tambah Produk',
        description: 'Isi nama, harga, dan stok awal.',
        to: `${PRP_PRODUCT}/create`,
      },
      {
        // The signed-in user is already user #1.
        done: (counts.value.users ?? 0) > 1,
        show: isHasPermission(USER_CREATE),
        title: 'Tambah staf',
        action: 'Tambah Staf',
        description: 'Buat akun kasir dan atur perannya per outlet.',
        to: `${PRP_USER}/create`,
      },
      {
        done: (counts.value.sales ?? 0) > 0,
        show: isHasPermission(TRANSACTION_CREATE) && isHasPermission(PRODUCT_READ),
        title: 'Buat transaksi pertama',
        action: 'Buka Kasir',
        description: 'Buka kasir, pilih produk, lalu bayar.',
        to: PRP_CASHIER,
      },
    ].filter((step) => step.show),
  );

  const loadOnboardingCounts = async () => {
    if (!outlet?.id) return;
    const [products, users, sales] = await Promise.all([
      isHasPermission(PRODUCT_CREATE)
        ? getListProduct({ page: 1, limit: 1, outlet_id: outlet.id })
            .then((r) => Number(r?.data?.data?.meta?.total ?? 0))
            .catch(() => undefined)
        : Promise.resolve(undefined),
      isHasPermission(USER_CREATE)
        ? getListUser({ page: 1, limit: 1 })
            .then((r) => Number(r?.data?.data?.meta?.total ?? 0))
            .catch(() => undefined)
        : Promise.resolve(undefined),
      isHasPermission(TRANSACTION_CREATE) && isHasPermission(PRODUCT_READ)
        ? getListTransaction({ page: 1, limit: 1, outlet_id: outlet.id })
            .then((r) => Number(r?.data?.data?.meta?.total ?? 0))
            .catch(() => undefined)
        : Promise.resolve(undefined),
    ]);
    counts.value = { products, users, sales };
  };

  onMounted(loadOnboardingCounts);

  return { steps };
}
