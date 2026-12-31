import { PREFIX_ROUTE_PATH, PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';
import { PERMISSIONS } from '@/modules/purchase/services/rbac.ts';

const crumbs = [
  { label: 'Beranda', route: '/landing', isActive: false },
  { label: 'Pembelian', route: PREFIX_ROUTE_PATH, isActive: true },
];

export default [
  {
    path: PREFIX_ROUTE_PATH,
    name: PREFIX_ROUTE_NAME,
    component: () => import('@/modules/purchase/pages/index.vue'),
    meta: { title: 'Pembelian', layout: 'default', permission: PERMISSIONS, breadcrumbs: crumbs },
  },
  {
    path: `${PREFIX_ROUTE_PATH}/suppliers`,
    name: `${PREFIX_ROUTE_NAME}-suppliers`,
    component: () => import('@/modules/purchase/pages/suppliers.vue'),
    meta: { title: 'Supplier', layout: 'default', permission: PERMISSIONS, breadcrumbs: crumbs },
  },
];
