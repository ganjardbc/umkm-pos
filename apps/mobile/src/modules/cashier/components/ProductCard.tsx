import { Image, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { rupiah } from '../../../helpers/format';
import { Tag } from '../../../components/Tag';
import { common } from '../../../styles/common';
import { colors, radius } from '../../../styles/theme';
import * as cart from '../helpers/cart';

export function ProductCard(props: { item: cart.Product; inCart: number; locked: boolean; onPress: () => void }) {
  const { item, inCart } = props;
  const soldOut = item.stock_qty - inCart <= 0;
  // Everything left being in the cart counts as sold out here.
  const stock = cart.stockTag(soldOut ? 0 : item.stock_qty, item.min_stock);
  return (
    <Card
      accessibilityState={{ disabled: soldOut || props.locked }}
      disabled={soldOut || props.locked}
      onPress={props.onPress}
      style={[common.gridCard, soldOut && common.disabled]}
    >
      <View>
        {item.thumbnail ? (
          <Image source={{ uri: item.thumbnail }} style={styles.image} />
        ) : (
          <View style={styles.image} />
        )}
        {stock && (
          <View style={{ position: 'absolute', top: 0, right: 0 }}>
            <Tag {...stock} />
          </View>
        )}
        {!!item.product_option_groups?.length && (
          <View style={{ position: 'absolute', bottom: 8, left: 8 }}>
            <Tag label="Ada pilihan" severity="info" />
          </View>
        )}
      </View>
      <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
      <Text numberOfLines={1} style={common.muted}>{item.product_categories?.name ?? '-'}</Text>
      <Text style={common.muted}>Stok: {item.stock_qty}</Text>
      <View style={common.between}>
        <Text style={common.price}>{rupiah(item.price)}</Text>
        {inCart > 0 && <Tag label={`${inCart}×`} severity="success" />}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.xl, backgroundColor: colors.imageBg },
});
