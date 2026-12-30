// Same rules as apps/merchant/src/modules/product-lists/helpers. No imports: form.check.ts runs it in plain Node.
export type OptionGroup = {
  name: string;
  is_required: boolean;
  allow_multiple: boolean;
  options: { name: string; price_delta: number }[];
};

/** Matches the API rule ^[a-z0-9-]+$. */
export const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

/** A money field's text. null when empty; keeps the decimals a stored price may have. */
export const parseAmount = (text: string): number | null => {
  const clean = text.replace(/[^\d.]/g, '');
  return clean ? Number(clean) || 0 : null;
};

/** API shape to form shape. */
export const toOptionGroups = (
  groups: { name: string; is_required?: boolean; allow_multiple?: boolean; product_options: { name: string; price_delta?: string | number }[] }[] = [],
): OptionGroup[] =>
  groups.map((group) => ({
    name: group.name,
    is_required: !!group.is_required,
    allow_multiple: !!group.allow_multiple,
    options: group.product_options.map((o) => ({ name: o.name, price_delta: Number(o.price_delta ?? 0) })),
  }));

/** An error message, or null when the groups can be saved. */
export function optionError(groups: OptionGroup[]): string | null {
  if (groups.length > 10) return 'Maksimal 10 grup opsi.';
  for (const group of groups) {
    if (!group.name.trim()) return 'Nama grup opsi wajib diisi.';
    if (!group.options.length) return `Grup "${group.name}" belum punya opsi.`;
    if (group.options.length > 20) return `Grup "${group.name}" maksimal 20 opsi.`;
    if (group.options.some((o) => !o.name.trim())) return `Nama opsi di grup "${group.name}" wajib diisi.`;
  }
  return null;
}
