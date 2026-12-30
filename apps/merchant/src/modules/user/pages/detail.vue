<template>
  <div class="max-w-3xl mx-auto space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <Button
          severity="secondary"
          icon="pi pi-arrow-left"
          size="small"
          aria-label="Kembali"
          @click="onBack"
        />
        <h1 class="text-lg font-semibold">
          Detail Pengguna
        </h1>
      </div>

      <Button
        v-if="userDetail && isCanUpdate"
        icon="pi pi-pencil"
        label="Ubah Pengguna"
        size="small"
        @click="onEdit"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat pengguna..." />

    <template v-else-if="userDetail">
      <!-- Hero Identity -->
      <div class="flex items-center justify-between gap-4 px-1 py-1">
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
              {{ userDetail.name }}
            </h2>
            <Tag
              :severity="userDetail.is_active ? 'success' : 'danger'"
              :value="userDetail.is_active ? 'Aktif' : 'Tidak Aktif'"
            />
          </div>
          <p class="text-sm text-gray-500 dark:text-gray-400 truncate">
            @{{ userDetail.username }}
          </p>
        </div>

        <Avatar
          :image="userDetail.avatar || undefined"
          :label="userDetail.avatar ? undefined : userDetail.name?.charAt(0)?.toUpperCase()"
          shape="circle"
          class="user-avatar shrink-0 w-17! h-17! text-2xl! font-bold! bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!"
        />
      </div>

      <!-- Informasi Pengguna -->
      <UiCard>
        <div class="space-y-1">
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
            Informasi Pengguna
          </h3>
          <div class="divide-y divide-gray-100 dark:divide-gray-800">
            <div class="flex items-center gap-3 py-2.5 first:pt-1">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 flex items-center justify-center">
                <i class="pi pi-user text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Nama Pengguna</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                  @{{ userDetail.username }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3 py-2.5">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center">
                <i class="pi pi-envelope text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Email</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                  {{ userDetail.email || '-' }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3 py-2.5 last:pb-0">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400 flex items-center justify-center">
                <i class="pi pi-shop text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Merchant</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                  {{ userDetail.merchants?.name || '-' }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </UiCard>

      <!-- Akses Outlet -->
      <UiCard>
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Akses Outlet ({{ userRoles.length }})
            </h3>
            <Button
              v-if="isCanUpdate"
              icon="pi pi-plus"
              label="Tetapkan Outlet"
              size="small"
              severity="secondary"
              variant="outlined"
              :disabled="!userDetail?.is_active"
              @click="onAssignOutlet"
            />
          </div>

          <div v-if="loadingUserRoles" class="flex justify-center py-6">
            <i class="pi pi-spin pi-spinner text-xl text-gray-400" />
          </div>

          <UiEmptyState
            v-else-if="!userRoles.length"
            icon="pi pi-building"
            title="Belum ada akses outlet"
            description="Tetapkan outlet dan peran agar pengguna ini bisa masuk ke outlet tersebut."
            class="py-6!"
          />

          <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
            <div
              v-for="(role, index) in userRoles"
              :key="index"
              class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 shrink-0 rounded-xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
                  <i class="pi pi-building text-base!" />
                </div>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                      {{ role.outlets?.name }}
                    </span>
                    <Tag :value="role.roles?.name" class="text-[10px]!" />
                  </div>
                  <div class="text-xs text-gray-500 dark:text-gray-400">
                    {{ role.roles?.role_permissions?.length || 0 }} hak akses
                  </div>
                </div>
              </div>

              <Button
                v-if="isCanUpdate"
                severity="danger"
                variant="text"
                label="Cabut"
                icon="pi pi-times"
                size="small"
                :disabled="!userDetail?.is_active"
                @click="onCheckRole(role)"
              />
            </div>
          </div>
        </div>
      </UiCard>
    </template>
  </div>

  <AssignOutletModal
    v-model:visibility="showAssignOutletModal"
    @cancel="cancelAssignOutletModal"
    @submit="submitAssignOutletModal"
  />
</template>
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import { getDetailUser, getUserRole, assignRoleToUser, revokeRoleFromUser } from '@/modules/user/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/user/services/constants.ts';
import { UPDATE } from '@/modules/user/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import AssignOutletModal from '@/modules/user/components/AssignOutletModal.vue';

const route = useRoute();
const router = useRouter();
const userID = computed(() => route.params.id as string);

// RBAC
const isCanUpdate = computed(() => isHasPermission(UPDATE));

// Fetch Detail
const loading = ref(true);
const userDetail = ref<any>(null);

const fetchDetail = async () => {
  loading.value = true;
  try {
    const response = await getDetailUser(userID.value);
    const { data } = response?.data || {};

    userDetail.value = data || null;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat data.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loading.value = false;
  }
};

// Fetch User Role
const userRoles = ref<any[]>([]);
const loadingUserRoles = ref(false);

const fetchUserRole = async () => {
  try {
    loadingUserRoles.value = true;
    const response = await getUserRole(userID.value);
    const { data } = response?.data || {};

    userRoles.value = data || [];
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat data.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loadingUserRoles.value = false;
  }
};

// Assign Outlet
const showAssignOutletModal = ref(false);

const onAssignOutlet = () => {
  showAssignOutletModal.value = !showAssignOutletModal.value;
};

// Assign Roles from User
const assignRole = async (userId: string, roleId: string, outletId: string) => {
  try {
    showLoading();
    const payload = {
      role_id: roleId,
      user_id: userId,
      outlet_id: outletId,
    };
    const response = await assignRoleToUser(payload);

    showAssignOutletModal.value = false;

    fetchUserRole();
    showToast({
      type: 'success',
      title: 'Berhasil.',
      message: response?.data?.message || 'Role berhasil ditetapkan.',
    });
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal menetapkan role.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    hideLoading();
  }
};

const cancelAssignOutletModal = () => {
  showAssignOutletModal.value = false;
};

const submitAssignOutletModal = (payload: any) => {
  assignRole(
    userID.value,
    payload?.role?.id,
    payload?.outlet?.id,
  );
};

// Revoke Roles from User
const revokeRole = async (userId: string, roleId: string, outletId: string) => {
  try {
    showLoading();
    const payload = {
      user_id: userId,
      role_id: roleId,
      outlet_id: outletId,
    };
    const response = await revokeRoleFromUser(payload);

    fetchUserRole();
    showToast({
      type: 'success',
      title: 'Berhasil.',
      message: response?.data?.message || 'Role berhasil dicabut.',
    });
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal mencabut role.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    hideLoading();
  }
};

const onCheckRole = (role: any) => {
  showConfirm({
    header: 'Cabut Role',
    message: 'Tindakan ini akan mencabut role pengguna dari outlet ini.',
    rejectLabel: 'Batal',
    acceptLabel: 'Cabut',
    type: 'danger',
    accept: () => {
      revokeRole(
        role?.user_id,
        role?.role_id,
        role?.outlet_id,
      );
    },
  });
};

// Methods
const onBack = () => {
  router.back();
};

const onEdit = () => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: {
      id: userID.value,
    },
  });
};

onMounted(() => {
  fetchDetail();
  fetchUserRole();
});
</script>

<style scoped>
.user-avatar:deep(img) {
  object-fit: cover;
}
</style>
