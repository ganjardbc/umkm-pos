<template>
  <div
    class="relative overflow-hidden flex items-center justify-center bg-gray-100 dark:bg-dark"
  >
    <!-- Empty state -->
    <template v-if="!normalizedSrc">
      <slot name="empty">
        <span
          v-if="fallbackText"
          class="font-bold uppercase select-none"
          :class="textClass"
        >
          {{ fallbackText }}
        </span>
        <i
          v-else
          :class="[fallbackIcon, iconClass]"
          aria-hidden="true"
        />
      </slot>
    </template>

    <!-- Image with loading & error overlay -->
    <template v-else>
      <img
        ref="imgRef"
        :src="normalizedSrc"
        :alt="alt"
        :loading="lazy ? 'lazy' : 'eager'"
        decoding="async"
        class="transition-opacity duration-200"
        :class="[
          imgClass,
          status === 'loaded' ? 'opacity-100' : 'opacity-0',
        ]"
        @load="handleLoad"
        @error="handleError"
      >

      <!-- Loading state (animated shimmer skeleton) -->
      <div
        v-if="status === 'loading'"
        class="absolute inset-0 overflow-hidden bg-gray-100 dark:bg-dark"
        aria-label="Memuat gambar"
      >
        <slot name="loading">
          <div class="ui-lazy-image__skeleton" aria-hidden="true" />
        </slot>
      </div>

      <!-- Error state -->
      <div
        v-else-if="status === 'error'"
        class="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gray-100 dark:bg-dark text-gray-400 dark:text-gray-500"
        :title="errorTitle"
      >
        <slot name="error">
          <span
            v-if="fallbackText"
            class="font-bold uppercase select-none"
            :class="textClass"
          >
            {{ fallbackText }}
          </span>
          <template v-else>
            <i
              :class="[errorIcon, iconClass]"
              aria-hidden="true"
            />
            <span
              v-if="showErrorLabel"
              class="text-[10px] font-medium leading-tight px-1 text-center"
            >
              Gagal dimuat
            </span>
          </template>
        </slot>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    src?: string | null;
    alt?: string;
    /** PrimeIcon class shown when src is empty. */
    fallbackIcon?: string;
    /** Optional initial text (e.g. "A") shown when src is empty or fails to load. */
    fallbackText?: string;
    /** PrimeIcon class shown when the image fails to load. */
    errorIcon?: string;
    /** Show a compact "Gagal dimuat" caption under the error icon. */
    showErrorLabel?: boolean;
    errorTitle?: string;
    /** Classes forwarded directly to the inner <img>. */
    imgClass?: string;
    /** Classes applied to fallback / error icon. */
    iconClass?: string;
    /** Classes applied to fallbackText initial. */
    textClass?: string;
    /** Use native lazy loading. */
    lazy?: boolean;
  }>(),
  {
    src: '',
    alt: '',
    fallbackIcon: 'pi pi-image',
    fallbackText: '',
    errorIcon: 'pi pi-image',
    showErrorLabel: false,
    errorTitle: 'Gambar gagal dimuat',
    imgClass: 'w-full h-full object-cover',
    iconClass: 'text-lg text-gray-300 dark:text-gray-600',
    textClass: 'text-base',
    lazy: true,
  },
);

type ImageStatus = 'empty' | 'loading' | 'loaded' | 'error';

const imgRef = ref<HTMLImageElement | null>(null);
const normalizedSrc = computed(() => (props.src ?? '').trim());
const status = ref<ImageStatus>(normalizedSrc.value ? 'loading' : 'empty');

const syncFromElement = () => {
  if (!normalizedSrc.value) {
    status.value = 'empty';
    return;
  }
  const el = imgRef.value;
  if (!el) return;
  if (el.complete) {
    status.value = el.naturalWidth > 0 ? 'loaded' : 'error';
  }
};

const handleLoad = () => {
  status.value = 'loaded';
};

const handleError = () => {
  status.value = 'error';
};

watch(normalizedSrc, async (val) => {
  if (!val) {
    status.value = 'empty';
    return;
  }
  status.value = 'loading';
  await nextTick();
  syncFromElement();
});

onMounted(() => {
  syncFromElement();
});
</script>

<style scoped>
.ui-lazy-image__skeleton {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgb(229 231 235 / 0.5) 0%,
    rgb(243 244 246 / 0.9) 50%,
    rgb(229 231 235 / 0.5) 100%
  );
  background-size: 200% 100%;
  animation: ui-lazy-image-shimmer 1.3s ease-in-out infinite;
}

:where(.dark, .dark *) .ui-lazy-image__skeleton {
  background: linear-gradient(
    90deg,
    rgb(39 39 42 / 0.7) 0%,
    rgb(63 63 70 / 0.75) 50%,
    rgb(39 39 42 / 0.7) 100%
  );
  background-size: 200% 100%;
}

@keyframes ui-lazy-image-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-lazy-image__skeleton {
    animation: none;
  }
}
</style>
