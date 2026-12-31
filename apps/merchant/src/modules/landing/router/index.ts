import {
  PREFIX_ROUTE_PATH,
  PREFIX_ROUTE_NAME
} from '@/modules/landing/services/constants';

export default [
  {
    path: PREFIX_ROUTE_PATH,
    name: PREFIX_ROUTE_NAME,
    component: () => import('@/modules/landing/pages/index.vue'),
    meta: {
      title: 'Beranda',
      layout: 'default',
      breadcrumbs: [
        {
          label: 'Beranda',
          route: '/landing',
          isActive: true,
        },
      ]
    }
  },
];
