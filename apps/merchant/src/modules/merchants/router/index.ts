import {
  PREFIX_ROUTE_PATH,
  PREFIX_ROUTE_NAME
} from '@/modules/merchants/services/constants.ts';
import {
  PERMISSIONS as MERCHANT_PERMISSIONS,
  UPDATE,
} from '@/modules/merchants/services/rbac.ts';
import {
  PERMISSIONS as OUTLET_PERMISSIONS,
} from '@/modules/outlet/services/rbac.ts';

// Tenants only view and edit their own merchant (taken from the logged-in
// session), so routes carry no :id. Listing/creating merchants is apps/admin.
// Combined with outlet management so /merchants is the single management page.
export default [
  {
    path: PREFIX_ROUTE_PATH,
    name: `${PREFIX_ROUTE_NAME}-detail`,
    component: () => import('@/modules/merchants/pages/detail.vue'),
    meta: {
      title: 'Merchant & Outlet',
      layout: 'default',
      permission: [...MERCHANT_PERMISSIONS, ...OUTLET_PERMISSIONS],
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Merchant & Outlet',
          route: PREFIX_ROUTE_PATH,
          isActive: true,
        },
      ]
    }
  },
  {
    path: `${PREFIX_ROUTE_PATH}/edit`,
    name: `${PREFIX_ROUTE_NAME}-edit`,
    component: () => import('@/modules/merchants/pages/edit.vue'),
    meta: {
      title: 'Edit Merchant',
      layout: 'default',
      permission: [UPDATE],
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: false,
        },
        {
          label: 'Merchant & Outlet',
          route: PREFIX_ROUTE_PATH,
          isActive: false,
        },
        {
          label: 'Edit Merchant',
          route: `${PREFIX_ROUTE_PATH}/edit`,
          isActive: true,
        },
      ]
    }
  },
];
