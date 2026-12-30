<template>
  <UiCard
    class="p-3! gap-0! rounded-2xl! border! border-gray-100! dark:border-white/5!"
    :interactive="canOrder"
    @click="handleCardClick"
  >
    <div class="flex items-start gap-3">
      <!-- Square thumbnail -->
      <div class="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-dark">
        <UiLazyImage
          :src="product.thumbnail"
          :alt="product.name"
          class="h-full w-full"
          :img-class="isSoldOut ? 'grayscale opacity-70' : ''"
          icon-class="text-2xl! text-slate-300 dark:text-slate-600"
        />

        <!-- Sold out overlay -->
        <div
          v-if="isSoldOut"
          class="absolute inset-0 flex items-center justify-center bg-black/55"
        >
          <Tag value="Habis" severity="danger" class="text-[11px]! font-bold! px-2! py-0.5!" />
        </div>

        <!-- Low stock badge -->
        <Tag
          v-else-if="isLowStock"
          :value="`Sisa ${product.stock_qty}`"
          severity="warn"
          class="absolute bottom-1.5 left-1.5 px-1.5! py-0.5! text-[10px]! font-bold! leading-none! shadow-sm"
        />

        <!-- Cart qty badge -->
        <Badge
          v-if="!isSoldOut && cartQty > 0"
          :value="cartQty"
          class="absolute right-1.5 top-1.5 shadow-md tabular-nums"
        />
      </div>

      <!-- Product details -->
      <div class="flex min-h-24 min-w-0 flex-1 flex-col justify-between gap-2">
        <div class="min-w-0 space-y-0.5">
          <h3 class="line-clamp-2 text-sm font-bold leading-snug text-slate-900 dark:text-slate-50">
            {{ product.name }}
          </h3>
          <div class="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            <span class="truncate">{{ product.product_categories?.name || 'Menu' }}</span>
            <span>•</span>
            <span
              class="shrink-0 tabular-nums"
              :class="isSoldOut ? 'text-red-500 font-semibold' : isLowStock ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''"
            >
              {{ isSoldOut ? 'Habis' : `Stok ${product.stock_qty}` }}
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2">
          <p
            class="truncate text-sm font-extrabold tabular-nums"
            :class="isSoldOut ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-primary dark:text-primary-400'"
          >
            {{ getCurrency(product.price) }}
          </p>

          <Button
            size="small"
            :label="buttonLabel"
            :icon="buttonIcon"
            :severity="isSoldOut ? 'secondary' : undefined"
            :variant="hasOptions ? 'outlined' : undefined"
            class="shrink-0 rounded-xl! px-3! py-1.5! text-xs! font-bold!"
            :disabled="disabled || isSoldOut || isMaxInCart"
            @click.stop="emit('add', product)"
          />
        </div>
      </div>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';

const props = withDefaults(
  defineProps<{
    product: any;
    disabled?: boolean;
    cartQty?: number;
  }>(),
  {
    disabled: false,
    cartQty: 0,
  },
);

const emit = defineEmits<{
  add: [product: any];
}>();

const isSoldOut = computed(() => Number(props.product.stock_qty) <= 0);
const isLowStock = computed(
  () =>
    !isSoldOut.value &&
    Number(props.product.min_stock) > 0 &&
    Number(props.product.stock_qty) <= Number(props.product.min_stock),
);
const isMaxInCart = computed(
  () => !isSoldOut.value && props.cartQty >= Number(props.product.stock_qty),
);
const hasOptions = computed(() => Boolean(props.product.product_option_groups?.length));
const canOrder = computed(() => !props.disabled && !isSoldOut.value && !isMaxInCart.value);

const buttonLabel = computed(() => {
  if (isSoldOut.value) return 'Habis';
  if (isMaxInCart.value) return 'Maks';
  return hasOptions.value ? 'Opsi' : 'Tambah';
});

const buttonIcon = computed(() => {
  if (isSoldOut.value) return '';
  if (isMaxInCart.value) return 'pi pi-check';
  return hasOptions.value ? 'pi pi-sliders-h' : 'pi pi-plus';
});

const handleCardClick = () => {
  if (!canOrder.value) return;
  emit('add', props.product);
};
</script>
