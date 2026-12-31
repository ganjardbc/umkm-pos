import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { useAuth } from '../../../helpers/auth';
import { rupiah, shortDate } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';

type Price = {
  id: string;
  purchase_id: string;
  purchased_on: string;
  supplier_name: string | null;
  outlet_name: string;
  qty: number;
  unit_price: number;
};

/** "Riwayat Harga Beli" of one product; hidden until it has been bought. */
export function PriceHistoryCard({ productId }: { productId: string }) {
  const { request } = useAuth();
  const [prices, setPrices] = useState<Price[]>([]);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      setError('');
      request<Price[]>(`/purchases/price-history?product_id=${productId}`)
        .then(setPrices)
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    }, [productId]),
  );

  if (error) return <ErrorText>Riwayat harga beli gagal dimuat. {error}</ErrorText>;
  if (!prices.length) return null;

  return (
    <Card>
      <Text accessibilityRole="header" style={common.productName}>Riwayat Harga Beli</Text>
      {prices.map((item, i) => {
        // Against the purchase before it; the oldest one shown has nothing to compare.
        const change = prices[i + 1] ? item.unit_price - prices[i + 1].unit_price : 0;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            onPress={() => router.push(`/purchases/${item.purchase_id}`)}
            style={[common.between, i > 0 && common.divided]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={common.message}>{item.supplier_name || 'Tanpa supplier'}</Text>
              <Text numberOfLines={1} style={common.muted}>
                {shortDate(item.purchased_on)} · {item.qty} buah · {item.outlet_name}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={common.value}>{rupiah(item.unit_price)}</Text>
              {!!change && (
                <Text style={[common.muted, { color: change > 0 ? colors.danger : colors.success }]}>
                  {change > 0 ? 'Naik' : 'Turun'} {rupiah(Math.abs(change))}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </Card>
  );
}
