import { SelectField } from '../../../components/SelectField';
import type { DrawerState } from '../helpers/drawer';

/** Only for an outlet with more than one drawer. */
export function DrawerSelect({ drawer, onChange }: { drawer: DrawerState; onChange: (walletId: string) => void }) {
  if (drawer.drawers.length < 2) return null;
  return (
    <SelectField
      title="Laci Kasir"
      placeholder="Pilih laci"
      value={drawer.drawerId}
      onChange={onChange}
      items={drawer.drawers.map((d) => ({
        id: d.id,
        label: drawer.required ? `${d.name} · ${d.is_open ? `Dibuka ${d.opened_by_name ?? '-'}` : 'Belum dibuka'}` : d.name,
      }))}
    />
  );
}
