import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '../styles/theme';

export type TabIconName = 'home' | 'cashier' | 'transactions' | 'shift' | 'account';

/** Crisp rounded 20×20 SVG icons for the bottom tab bar: filled when focused, clean outline when unfocused. */
export function TabIcon({
  name,
  color,
  focused,
}: {
  name: TabIconName;
  color: ColorValue | null | undefined;
  focused: boolean;
}) {
  const tint = typeof color === 'string' ? color : colors.faint;
  const inner = focused ? colors.white : tint;

  switch (name) {
    case 'home':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10.5L12 3l9 7.5V19.5a2 2 0 0 1-2 2h-4.5v-5.5a1.5 1.5 0 0 0-1.5-1.5h-2a1.5 1.5 0 0 0-1.5 1.5v5.5H5a2 2 0 0 1-2-2V10.5Z"
            fill={focused ? tint : 'none'}
            stroke={tint}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'cashier':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Rect
            x={3}
            y={3.5}
            width={18}
            height={17}
            rx={3}
            fill={focused ? tint : 'none'}
            stroke={tint}
            strokeWidth={1.9}
          />
          <Path
            d="M7.5 8.5h9"
            stroke={inner}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Circle cx={8.5} cy={13} r={1.1} fill={inner} />
          <Circle cx={12} cy={13} r={1.1} fill={inner} />
          <Circle cx={15.5} cy={13} r={1.1} fill={inner} />
          <Circle cx={8.5} cy={16.5} r={1.1} fill={inner} />
          <Path
            d="M12 16.5h3.5"
            stroke={inner}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'transactions':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v17.2l-2.3-1.5-2.3 1.5-2.4-1.5-2.4 1.5-2.3-1.5L5 21.2V4Z"
            fill={focused ? tint : 'none'}
            stroke={tint}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M8.5 8h7M8.5 12h4.5"
            stroke={inner}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'shift':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle
            cx={12}
            cy={12}
            r={9}
            fill={focused ? tint : 'none'}
            stroke={tint}
            strokeWidth={1.9}
          />
          <Path
            d="M12 7.5V12l3 2"
            stroke={inner}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'account':
      return (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Circle
            cx={12}
            cy={8}
            r={4}
            fill={focused ? tint : 'none'}
            stroke={tint}
            strokeWidth={1.9}
          />
          <Path
            d="M4.5 20a7.5 7.5 0 0 1 15 0"
            fill={focused ? tint : 'none'}
            stroke={tint}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
        </Svg>
      );
  }
}
