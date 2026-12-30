<template>
  <div class="max-w-2xl mx-auto space-y-5">
    <!-- Loading State -->
    <UiLoading v-if="loading" message="Memuat profil..." />

    <!-- Error State -->
    <UiCard v-else-if="loadError">
      <div class="flex flex-col items-center gap-3 py-6 text-center">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ loadError }}
        </p>
        <Button
          label="Coba Lagi"
          icon="pi pi-refresh"
          size="small"
          @click="fetchProfile"
        />
      </div>
    </UiCard>

    <template v-else-if="profile">
      <!-- Hero Identity (no card wrapper, round avatar on right — mirrors mobile) -->
      <div class="flex items-center justify-between gap-4 px-1 py-1">
        <div class="min-w-0 flex-1 space-y-1">
          <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
            {{ profile.name }}
          </h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 truncate">
            @{{ profile.username }}
          </p>
          <button
            v-if="editProfileMenu"
            type="button"
            class="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700 transition-opacity hover:opacity-80 cursor-pointer dark:bg-primary-900 dark:text-primary-200"
            @click="navigateTo(editProfileMenu.route)"
          >
            <span>Ubah Profil</span>
            <i class="pi pi-chevron-right text-[10px]!" />
          </button>
        </div>

        <Avatar
          :image="profile.avatar || undefined"
          :label="profile.avatar ? undefined : profile.name?.charAt(0)?.toUpperCase()"
          shape="circle"
          class="profile-avatar shrink-0 w-17! h-17! text-2xl! font-bold! bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!"
        />
      </div>

      <!-- Informasi Akun -->
      <UiCard>
        <div class="space-y-1">
          <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
            Informasi Akun
          </h2>
          <div class="divide-y divide-gray-100 dark:divide-gray-800">
            <div
              v-for="item in accountInfo"
              :key="item.label"
              class="flex items-center gap-3 py-2.5 first:pt-1 last:pb-0"
            >
              <div
                class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
                :class="item.badgeClass"
              >
                <i :class="[item.icon, 'text-sm!']" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">
                  {{ item.label }}
                </div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                  {{ item.value }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </UiCard>

      <!-- Keamanan & Akun -->
      <UiCard v-if="securityMenus.length > 0">
        <div class="space-y-1">
          <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
            Keamanan & Akun
          </h2>
          <div class="divide-y divide-gray-100 dark:divide-gray-800">
            <button
              v-for="menu in securityMenus"
              :key="menu.route"
              type="button"
              class="w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-xl text-left cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-white/5"
              @click="navigateTo(menu.route)"
            >
              <div
                class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center"
                :class="menu.badgeClass"
              >
                <i :class="[menu.icon, 'text-base!']" />
              </div>
              <div class="min-w-0 flex-1">
                <div
                  class="text-sm font-semibold truncate"
                  :class="menu.danger ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-50'"
                >
                  {{ menu.label }}
                </div>
                <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {{ menu.description }}
                </div>
              </div>
              <i class="pi pi-chevron-right text-xs! text-gray-400 dark:text-gray-500 shrink-0" />
            </button>
          </div>
        </div>
      </UiCard>

      <!-- Logout -->
      <Button
        severity="secondary"
        variant="outlined"
        icon="pi pi-power-off"
        label="Keluar"
        fluid
        @click="handleLogout"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { isHasPermission } from '@/helpers/auth.ts';
import { logout } from '@umkm-pos/ui/http';
import { PREFIX_ROUTE_PATH as PRP_AUTH } from '@/modules/auth/services/constants.ts';
import { LIST_MENU } from '@/modules/settings/services/constants.ts';
import { getDetailprofile } from '@/modules/profile/services/api.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const router = useRouter();

const MENU_BADGE_MAP: Record<string, { badgeClass: string; danger?: boolean }> = {
  'settings-change-password': {
    badgeClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400',
  },
  'settings-set-pin': {
    badgeClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
  },
  'settings-change-email': {
    badgeClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
  },
  'settings-deactivate-account': {
    badgeClass: 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400',
    danger: true,
  },
};

const permittedMenus = computed(() => LIST_MENU.filter((item) => isHasPermission(item.permission)));

const editProfileMenu = computed(() =>
  permittedMenus.value.find((item) => item.route === 'settings-edit-profile') || null,
);

const securityMenus = computed(() =>
  permittedMenus.value
    .filter((item) => item.route !== 'settings-edit-profile')
    .map((item) => ({
      ...item,
      badgeClass:
        MENU_BADGE_MAP[item.route]?.badgeClass
        ?? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
      danger: MENU_BADGE_MAP[item.route]?.danger ?? false,
    })),
);

const navigateTo = (routeName: string) => router.push({ name: routeName });

// Profile
const profile = ref<any>(null);
const loading = ref(true);
const loadError = ref('');

const accountInfo = computed(() => {
  if (!profile.value) return [];
  return [
    {
      label: 'Nama Pengguna',
      value: `@${profile.value.username || '-'}`,
      icon: 'pi pi-user',
      badgeClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400',
    },
    {
      label: 'Email',
      value: profile.value.email || '-',
      icon: 'pi pi-envelope',
      badgeClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
    },
    ...(profile.value.merchants?.name
      ? [
          {
            label: 'Merchant',
            value: profile.value.merchants.name,
            icon: 'pi pi-shop',
            badgeClass: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400',
          },
        ]
      : []),
  ];
});

const fetchProfile = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const response = await getDetailprofile();
    const { data } = response?.data || {};
    profile.value = data || null;
  } catch (error) {
    const message = getErrorMessage(error) || 'Terjadi kesalahan saat memuat profil.';
    loadError.value = message;
    showToast({
      type: 'error',
      title: 'Gagal memuat profil.',
      message,
    });
  } finally {
    loading.value = false;
  }
};

const handleLogout = () => {
  showConfirm({
    header: 'Keluar dari Akun?',
    message: 'Anda perlu masuk kembali untuk melanjutkan transaksi.',
    rejectLabel: 'Batal',
    acceptLabel: 'Keluar',
    type: 'warn',
    accept: () => {
      logout();

      showToast({
        type: 'success',
        title: 'Berhasil Keluar',
      });
      router.push(PRP_AUTH);
    },
  });
};

onMounted(() => {
  fetchProfile();
});
</script>

<style scoped>
.profile-avatar:deep(img) {
  object-fit: cover;
}
</style>
