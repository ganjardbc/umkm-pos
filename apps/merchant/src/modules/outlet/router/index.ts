import {
  PREFIX_ROUTE_PATH,
  PREFIX_ROUTE_NAME,
} from '@/modules/outlet/services/constants.ts';

import {
  PREFIX_ROUTE_PATH as MERCHANT_ROUTE_PATH,
} from '@/modules/merchants/services/constants.ts';
import {
  PERMISSIONS as MERCHANT_PERMISSIONS,
} from '@/modules/merchants/services/rbac.ts';

import {
  PERMISSIONS,
} from '@/modules/outlet/services/rbac.ts';

export default [
  {
    path: PREFIX_ROUTE_PATH,
    name: PREFIX_ROUTE_NAME,
    redirect: MERCHANT_ROUTE_PATH,
    meta: {
      title: 'Merchant & Outlet',
      layout: 'default',
      permission: [...MERCHANT_PERMISSIONS, ...PERMISSIONS],
    },
  },
  {
    path: `${PREFIX_ROUTE_PATH}/detail/:id`,
    name: `${PREFIX_ROUTE_NAME}-detail`,
    component: () => import('@/modules/outlet/pages/detail.vue'),
    meta: {
      title: 'Outlet',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Merchant & Outlet',
          route: MERCHANT_ROUTE_PATH,
          isActive: false,
        },
        {
          label: 'Detail',
          route: `${PREFIX_ROUTE_PATH}/:id`,
          isActive: true,
        },
      ]
    }
  },

  {
    path: `${PREFIX_ROUTE_PATH}/edit/:id/`,
    name: `${PREFIX_ROUTE_NAME}-edit`,
    component: () => import('@/modules/outlet/pages/edit.vue'),
    meta: {
      title: 'Outlet',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Merchant & Outlet',
          route: MERCHANT_ROUTE_PATH,
          isActive: false,
        },
        {
          label: 'Edit',
          route: `${PREFIX_ROUTE_PATH}/:id/edit`,
          isActive: true,
        },
      ]
    }
  },

  {
    path: `${PREFIX_ROUTE_PATH}/create`,
    name: `${PREFIX_ROUTE_NAME}-create`,
    component: () => import('@/modules/outlet/pages/create.vue'),
    meta: {
      title: 'Outlet',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Merchant & Outlet',
          route: MERCHANT_ROUTE_PATH,
          isActive: false,
        },
        {
          label: 'Tambah',
          route: `${PREFIX_ROUTE_PATH}/create`,
          isActive: true,
        },
      ]
    }
  },
];
