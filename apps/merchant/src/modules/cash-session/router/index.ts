import type { RouteLocation } from 'vue-router';
import {
  PREFIX_ROUTE_PATH,
  PREFIX_ROUTE_NAME,
} from '@/modules/cash-session/services/constants.ts';

import {
  PERMISSIONS,
} from '@/modules/cash-session/services/rbac.ts';

export default [
  // Addresses from before this moved into the cashier menu.
  { path: '/cash-session/:rest(.*)*', redirect: (to: RouteLocation) => to.path.replace('/cash-session', PREFIX_ROUTE_PATH) },
  {
    path: `${PREFIX_ROUTE_PATH}/history`,
    name: `${PREFIX_ROUTE_NAME}-history`,
    component: () => import('@/modules/cash-session/pages/History.vue'),
    meta: {
      title: 'Riwayat Kasir',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Kasir',
          route: PREFIX_ROUTE_PATH,
          isActive: false,
        },
        {
          label: 'Riwayat',
          route: `${PREFIX_ROUTE_PATH}/history`,
          isActive: true,
        },
      ]
    }
  },
  {
    path: `${PREFIX_ROUTE_PATH}/cash`,
    name: `${PREFIX_ROUTE_NAME}-cash`,
    component: () => import('@/modules/cash-session/pages/CashDrawer.vue'),
    meta: {
      title: 'Kas Laci',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Kasir',
          route: PREFIX_ROUTE_PATH,
          isActive: false,
        },
        {
          label: 'Kas Laci',
          route: `${PREFIX_ROUTE_PATH}/cash`,
          isActive: true,
        },
      ]
    }
  },
  {
    path: `${PREFIX_ROUTE_PATH}/detail/:id`,
    name: `${PREFIX_ROUTE_NAME}-detail`,
    component: () => import('@/modules/cash-session/pages/detail.vue'),
    meta: {
      title: 'Detail Sesi Kasir',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Kasir',
          route: PREFIX_ROUTE_PATH,
          isActive: true,
        },
      ]
    }
  },
];
