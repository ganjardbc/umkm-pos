import { useEffect, useState } from 'react';

import { FilterChips } from '../../../components/FilterChips';
import { useAuth } from '../../../helpers/auth';
import { CATEGORY_READ } from '../services/rbac';

type Category = { id: string; name: string };

/** Category chips of a product list. `chips` is null without categories or the permission to read them. */
export function useCategoryFilter() {
  const { outlet, request } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState('');

  // Only filter chips: a failure is retried together with the products.
  const reload = () => {
    if (!outlet?.permissions.includes(CATEGORY_READ)) return;
    request<Category[]>('/products/categories/active/list')
      .then(setCategories)
      .catch(() => {});
  };

  useEffect(reload, [outlet?.id]);

  const chips = categories.length > 0 && (
    <FilterChips
      items={[{ id: '', name: 'Semua Kategori' }, ...categories].map((c) => ({ value: c.id, label: c.name }))}
      selected={category}
      onSelect={setCategory}
    />
  );

  return { category, chips, reload };
}
