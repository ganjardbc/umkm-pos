import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { SearchInput } from '../../../components/SearchInput';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';

type Option = { id: string; name: string; stock_qty: number };

/** Search and tap a product to put it in the purchase. Mount only while open. */
export function ProductPickerSheet(props: { chosen: Set<string>; onPick: (product: Option) => void; onClose: () => void }) {
  const { outlet, request } = useAuth();
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<Option[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      setError('');
      try {
        const { data } = await request<{ data: Option[] }>(
          `/products?outlet_id=${outlet?.id}&search=${encodeURIComponent(search.trim())}&limit=20`,
        );
        if (current) setFound(data);
      } catch (e) {
        if (current) setError(e instanceof Error ? e.message : String(e));
      }
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search]);

  const options = found?.filter((p) => !props.chosen.has(p.id));

  return (
    <Sheet title="Tambah Barang" onClose={props.onClose}>
      <SearchInput label="Cari produk" placeholder="Cari produk..." value={search} onChangeText={setSearch} />
      {!!error && <ErrorText>{error}</ErrorText>}
      {!options && !error && <Loading />}
      {options?.length === 0 && <EmptyState icon="box" title="Produk tidak ditemukan" />}
      {options?.map((product) => (
        <Card key={product.id} onPress={() => props.onPick(product)}>
          <View style={common.between}>
            <Text numberOfLines={1} style={[common.productName, { flex: 1 }]}>{product.name}</Text>
            <Text style={common.muted}>Stok {product.stock_qty}</Text>
          </View>
        </Card>
      ))}
    </Sheet>
  );
}
