import { PREFIX_ROUTE_PATH, PREFIX_ROUTE_NAME } from '@/modules/wallet/services/constants.ts';
import { MANAGE, PERMISSIONS } from '@/modules/wallet/services/rbac.ts';

const crumbs = [
  { label: 'Beranda', route: '/landing', isActive: false },
  { label: 'Kas & Rekening', route: PREFIX_ROUTE_PATH, isActive: true },
];

export default [
  {
    path: PREFIX_ROUTE_PATH,
    name: PREFIX_ROUTE_NAME,
    component: () => import('@/modules/wallet/pages/index.vue'),
    meta: { title: 'Kas & Rekening', layout: 'default', permission: PERMISSIONS, breadcrumbs: crumbs },
  },
  {
    path: `${PREFIX_ROUTE_PATH}/manage`,
    name: `${PREFIX_ROUTE_NAME}-manage`,
    component: () => import('@/modules/wallet/pages/manage.vue'),
    meta: { title: 'Kelola Wallet', layout: 'default', permission: [MANAGE], breadcrumbs: crumbs },
  },
  {
    path: `${PREFIX_ROUTE_PATH}/categories`,
    name: `${PREFIX_ROUTE_NAME}-categories`,
    component: () => import('@/modules/wallet/pages/categories.vue'),
    meta: { title: 'Kategori', layout: 'default', permission: [MANAGE], breadcrumbs: crumbs },
  },
  {
    path: `/cash-flow`,
    name: `${PREFIX_ROUTE_NAME}-cash-flow`,
    component: () => import('@/modules/wallet/pages/cash-flow.vue'),
    meta: {
      title: 'Arus Kas',
      layout: 'default',
      permission: PERMISSIONS,
      breadcrumbs: [crumbs[0], { label: 'Arus Kas', route: `/cash-flow`, isActive: true }],
    },
  },
  {
    path: `${PREFIX_ROUTE_PATH}/:id`,
    name: `${PREFIX_ROUTE_NAME}-detail`,
    component: () => import('@/modules/wallet/pages/detail.vue'),
    meta: { title: 'Kas & Rekening', layout: 'default', permission: PERMISSIONS, breadcrumbs: crumbs },
  },
];
