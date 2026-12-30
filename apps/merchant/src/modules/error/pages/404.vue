<template>
  <div class="w-full min-h-[calc(100vh-140px)] flex items-center justify-center px-4">
    <div class="max-w-md w-full text-center space-y-5">
      <div class="mx-auto w-16 h-16 rounded-2xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
        <i class="pi pi-compass text-2xl!" />
      </div>

      <div class="space-y-2">
        <span class="inline-block rounded-full bg-gray-100 dark:bg-dark-secondary px-3 py-0.5 text-xs font-bold tracking-wider text-gray-500 dark:text-gray-400">
          ERROR 404
        </span>
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          Halaman Tidak Ditemukan
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia.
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
