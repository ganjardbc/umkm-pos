import { PATH_REPORT, PREFIX_ROUTE_PATH, PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';
import { CREATE, PERMISSIONS } from '@/modules/purchase/services/rbac.ts';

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
  {
    path: `${PREFIX_ROUTE_PATH}/create`,
    name: `${PREFIX_ROUTE_NAME}-create`,
    component: () => import('@/modules/purchase/pages/create.vue'),
    meta: {
      title: 'Catat Pembelian',
      layout: 'default',
      permission: [CREATE],
      breadcrumbs: [
        crumbs[0],
        { ...crumbs[1], isActive: false },
        { label: 'Catat', route: `${PREFIX_ROUTE_PATH}/create`, isActive: true },
      ],
    },
  },
  {
    path: PATH_REPORT,
    name: `${PREFIX_ROUTE_NAME}-report`,
    component: () => import('@/modules/purchase/pages/report.vue'),
    meta: {
      title: 'Laporan Pembelian',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [crumbs[0], { label: 'Laporan Pembelian', route: PATH_REPORT, isActive: true }],
    },
  },
  {
    path: `${PREFIX_ROUTE_PATH}/:id`,
    name: `${PREFIX_ROUTE_NAME}-detail`,
    component: () => import('@/modules/purchase/pages/detail.vue'),
    meta: { title: 'Pembelian', layout: 'default', permission: PERMISSIONS, breadcrumbs: crumbs },
  },
];
