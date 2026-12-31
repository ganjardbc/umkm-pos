import { Text, type ColorValue } from 'react-native';

// PrimeIcons, the set the web uses. Codes come from primeicons.css.
const GLYPHS = { minus: '\ue90f', trash: '\ue93d', search: '\ue908', times: '\ue90b', cart: '\ue980', clock: '\ue940', lock: '\ue95f', lockOpen: '\ue96a', ban: '\ue935', eye: '\ue966', info: '\ue924', eyeSlash: '\ue965', plus: '\ue90d', bell: '\ue97c', building: '\ue9cf', sitemap: '\ue96e', print: '\ue94b', share: '\ue97a', filter: '\ue94c', sliders: '\ue992', box: '\ue9d9', users: '\ue941', user: '\ue939', camera: '\ue96c', powerOff: '\ue95c', chevronLeft: '\ue900', chevronRight: '\ue901', arrowRight: '\ue91b', globe: '\ue94f', warning: '\ue922', dashboard: '\uea12', home: '\ue925', tags: '\ue95d', warehouse: '\uea11', shop: '\uea38', chartBar: '\ue96d', chartLine: '\ue98b', download: '\ue956', fileExport: '\ue9f8', qrcode: '\ue9ce', wallet: '\ue9c3', phone: '\ue9b8', mapMarker: '\ue968', desktop: '', list: '', bars: '', ellipsis: '\ue951', truck: '\uea00', shoppingBag: '\ue9e5', history: '\ue9da', transfer: '\ue9fc', bank: '\uea1a', mobile: '\ue982', cog: '\ue94a', pencil: '\ue942', check: '\ue909', chevronDown: '' };

export type IconName = keyof typeof GLYPHS;

export function Icon(props: { name: IconName; color: ColorValue; size?: number }) {
  return (
    <Text accessible={false} style={{ fontFamily: 'primeicons', fontSize: props.size ?? 20, color: props.color }}>
      {GLYPHS[props.name]}
    </Text>
  );
}
