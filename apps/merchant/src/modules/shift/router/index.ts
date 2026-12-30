import {
  PREFIX_ROUTE_PATH,
  PREFIX_ROUTE_NAME,
} from '@/modules/shift/services/constants.ts';

import {
  PERMISSIONS,
} from '@/modules/shift/services/rbac.ts';

export default [
  {
    path: PREFIX_ROUTE_PATH,
    name: PREFIX_ROUTE_NAME,
    component: () => import('@/modules/shift/pages/index.vue'),
    meta: {
      title: 'Shift',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Shift',
          route: PREFIX_ROUTE_PATH,
          isActive: true,
        },
      ]
    }
  },
  {
    path: `${PREFIX_ROUTE_PATH}/history`,
    name: `${PREFIX_ROUTE_NAME}-history`,
    component: () => import('@/modules/shift/pages/HistoryShift.vue'),
    meta: {
      title: 'Riwayat Shift',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Shift',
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
    component: () => import('@/modules/shift/pages/CashDrawer.vue'),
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
          label: 'Shift',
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
    component: () => import('@/modules/shift/pages/detail.vue'),
    meta: {
      title: 'Shift',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Shift',
          route: PREFIX_ROUTE_PATH,
          isActive: true,
        },
      ]
    }
  },
];
