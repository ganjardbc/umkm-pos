import { Image, Text, View } from 'react-native';

import { common } from '../styles/common';

/** A picture, or the first letter of `name` without one. 44pt rounded square unless `size` or `round` says otherwise. */
export function Avatar(props: { uri?: string | null; name: string; size?: number; round?: boolean; label?: string }) {
  const size = props.size ?? 44;
  const style = [common.avatar, { width: size, height: size }, props.round && { borderRadius: size / 2 }];
  return props.uri ? (
    <Image accessibilityLabel={props.label} source={{ uri: props.uri }} style={style} />
  ) : (
    <View style={style}>
      <Text style={common.avatarText}>{props.name.charAt(0).toUpperCase()}</Text>
    </View>
  );
}
