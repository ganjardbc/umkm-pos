<template>
  <UiCard>
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-7 h-7 rounded-lg bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center shrink-0">
            <i class="pi pi-qrcode text-xs!" />
          </span>
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
            QR Menu Pelanggan
          </h3>
        </div>
        <Button
          icon="pi pi-expand"
          size="small"
          text
          rounded
          severity="secondary"
          aria-label="Perbesar QR"
          title="Perbesar QR"
          @click="emit('expand')"
        />
      </div>

      <Message
        v-if="!outlet?.guest_session_secret"
        severity="warn"
        size="small"
      >
        Kode rahasia belum diatur. Pelanggan belum bisa masuk sebelum kode diatur.
      </Message>

      <!-- Printable / downloadable QR poster -->
      <div
        ref="qrCardRef"
        class="rounded-2xl bg-linear-to-b from-primary-50 via-white to-stone-50 p-4 text-center ring-1 ring-primary-100 cursor-pointer transition-all duration-150 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99]"
        title="Klik untuk memperbesar"
        @click="emit('expand')"
      >
        <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-primary-700">
          Scan Untuk Pesan
        </p>
        <p class="mt-1 text-base font-extrabold text-slate-900 truncate">
          {{ outlet?.name || '-' }}
        </p>

        <div class="mt-3 flex justify-center">
          <div class="rounded-2xl bg-white p-3 shadow-xs ring-1 ring-slate-200">
            <img
              v-if="qrCodeDataUrl"
              :src="qrCodeDataUrl"
              :alt="`QR ${outlet?.name}`"
              class="h-48 w-48 rounded-lg block"
            >
            <div
              v-else
              class="h-48 w-48 flex items-center justify-center text-slate-300"
            >
              <i class="pi pi-spin pi-spinner text-2xl" />
            </div>
          </div>
        </div>

        <div class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">
          <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Kode:</span>
          <span class="font-mono text-xs font-bold text-slate-900">
            {{ outlet?.guest_session_secret || 'BELUM DIATUR' }}
          </span>
        </div>
      </div>

      <!-- Scan URL with copy action -->
      <div class="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-dark px-3 py-2">
        <i class="pi pi-link text-xs! text-gray-400 shrink-0" />
        <span class="min-w-0 flex-1 text-xs text-gray-600 dark:text-gray-300 truncate">
          {{ customerCatalogUrl }}
        </span>
        <Button
          :icon="copied ? 'pi pi-check' : 'pi pi-copy'"
          size="small"
          text
          rounded
          :severity="copied ? 'success' : 'secondary'"
          aria-label="Salin tautan menu"
          title="Salin tautan menu"
          class="w-7! h-7! shrink-0"
          @click="copyUrl"
        />
      </div>

      <!-- Action buttons -->
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button
          icon="pi pi-download"
          label="Download"
          severity="secondary"
          variant="outlined"
          fluid
          :disabled="!qrCodeDataUrl"
          @click="downloadQrCard"
        />
        <Button
          icon="pi pi-print"
          label="Cetak"
          fluid
          :disabled="!qrCodeDataUrl"
          @click="printQrCard"
        />
      </div>

      <a
        :href="customerCatalogUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center justify-center gap-1.5 text-xs font-semibold text-primary dark:text-primary-400 hover:underline pt-0.5"
      >
        <span>Buka halaman menu pelanggan</span>
        <i class="pi pi-external-link text-[10px]!" />
      </a>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import html2canvas from 'html2canvas';
import QRCode from 'qrcode';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { showToast } from '@umkm-pos/ui/helpers/toast';

const props = defineProps<{
  outlet: any;
}>();

const emit = defineEmits<{
  expand: [];
}>();

const qrCardRef = ref<HTMLElement | null>(null);
const qrCodeDataUrl = ref('');
const copied = ref(false);

const customerCatalogUrl = computed(() => {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/menu/${props.outlet?.id || ''}`;
});

const generateQrCode = async () => {
  if (!props.outlet?.id) {
    qrCodeDataUrl.value = '';
    return;
  }
  try {
    qrCodeDataUrl.value = await QRCode.toDataURL(customerCatalogUrl.value, {
      width: 256,
      margin: 1,
      color: {
        dark: '#111827',
        light: '#ffffff',
      },
    });
  } catch {
    qrCodeDataUrl.value = '';
  }
};

const copyUrl = async () => {
  try {
    await navigator.clipboard.writeText(customerCatalogUrl.value);
    copied.value = true;
    showToast({ type: 'success', title: 'Disalin', message: 'Tautan menu QR disalin.' });
    setTimeout(() => {
      copied.value = false;
    }, 1800);
  } catch {
    showToast({ type: 'error', title: 'Gagal menyalin', message: 'Salin tautan secara manual.' });
  }
};

const downloadQrCard = async () => {
  if (!qrCardRef.value || !props.outlet) return;
  try {
    const canvas = await html2canvas(qrCardRef.value, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      logging: false,
      allowTaint: true,
    });
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `outlet-qr-${props.outlet.slug || props.outlet.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    showToast({ type: 'error', title: 'Gagal mengunduh', message: 'Tidak dapat menyimpan gambar QR.' });
  }
};

const printQrCard = () => {
  if (!qrCodeDataUrl.value || !props.outlet) return;
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) return;

  printWindow.document.write(`
    <html>
      <head>
        <title>Outlet QR - ${props.outlet.name}</title>
        <style>
          body { margin: 0; padding: 32px; font-family: Arial, sans-serif; background: #ffffff; color: #111827; }
          .card { max-width: 420px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 24px; padding: 24px; text-align: center; box-sizing: border-box; }
          .qr { width: 256px; height: 256px; margin: 20px auto; display: block; }
          .label { font-size: 12px; letter-spacing: 0.24em; text-transform: uppercase; color: #b45309; font-weight: 700; }
          .title { font-size: 30px; font-weight: 700; margin: 8px 0; }
          .muted { color: #64748b; font-size: 14px; line-height: 1.5; }
          .info { margin-top: 20px; text-align: left; border: 1px solid #e5e7eb; border-radius: 16px; padding: 16px; }
          .info strong { display: block; margin-bottom: 6px; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: #94a3b8; }
          .url { word-break: break-all; font-size: 14px; }
          .secret { font-family: monospace; font-size: 24px; font-weight: 700; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="label">Scan Untuk Pesan</div>
          <div class="title">${props.outlet.name}</div>
          <div class="muted">Scan QR lalu masukkan kode rahasia untuk mulai memesan.</div>
          <img class="qr" src="${qrCodeDataUrl.value}" alt="Outlet QR">
          <div class="info"><strong>Scan URL</strong><div class="url">${customerCatalogUrl.value}</div></div>
          <div class="info"><strong>Kode Rahasia</strong><div class="secret">${props.outlet.guest_session_secret || 'BELUM DIATUR'}</div></div>
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
};

watch(() => props.outlet?.id, generateQrCode, { immediate: true });
</script>
