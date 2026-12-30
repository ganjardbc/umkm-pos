<template>
  <div class="w-full min-h-[calc(100vh-140px)] flex items-center justify-center px-4">
    <div class="max-w-md w-full text-center space-y-5">
      <div class="mx-auto w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 flex items-center justify-center">
        <i class="pi pi-lock text-2xl!" />
      </div>

      <div class="space-y-2">
        <span class="inline-block rounded-full bg-gray-100 dark:bg-dark-secondary px-3 py-0.5 text-xs font-bold tracking-wider text-gray-500 dark:text-gray-400">
          ERROR 403
        </span>
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          Akses Ditolak
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          Anda tidak memiliki izin untuk membuka halaman ini. Hubungi owner atau admin outlet jika merasa ini keliru.
        </p>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Button
          severity="secondary"
          variant="outlined"
          size="small"
          icon="pi pi-arrow-left"
          label="Kembali"
          @click="router.back()"
        />
        <Button
          severity="primary"
          size="small"
          icon="pi pi-home"
          label="Ke Beranda"
          as="router-link"
          to="/landing"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

const router = useRouter();
</script>