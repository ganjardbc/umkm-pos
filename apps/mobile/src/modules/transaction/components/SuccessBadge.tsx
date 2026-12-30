import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, tags } from '../../../styles/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const SIZE = 84;
const CENTER = SIZE / 2;
const CHECK_LENGTH = 36;

/** Smooth scalloped seal path (like a verified / payment-success badge). */
function scallopPath(cx: number, cy: number, lobes: number, valleyR: number, peakCtrlR: number): string {
  const step = (Math.PI * 2) / lobes;
  const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  const startAngle = -Math.PI / 2 - step / 2;
  const parts = [`M ${pt(valleyR, startAngle)}`];
  for (let i = 0; i < lobes; i++) {
    const peakAngle = -Math.PI / 2 + i * step;
    const nextValleyAngle = peakAngle + step / 2;
    parts.push(`Q ${pt(peakCtrlR, peakAngle)} ${pt(valleyR, nextValleyAngle)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

const HALO_SEAL = scallopPath(CENTER, CENTER, 12, 33.5, 40);
const INNER_SEAL = scallopPath(CENTER, CENTER, 12, 25, 30.5);

export function SuccessBadge() {
  const sealScale = useRef(new Animated.Value(0.35)).current;
  const sealRotate = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.5)).current;
  const rippleScale = useRef(new Animated.Value(0.8)).current;
  const rippleOpacity = useRef(new Animated.Value(0.5)).current;
  const checkOffset = useRef(new Animated.Value(CHECK_LENGTH)).current;

  useEffect(() => {
    const pop = Animated.parallel([
      Animated.spring(sealScale, {
        toValue: 1,
        friction: 6,
        tension: 95,
        useNativeDriver: true,
      }),
      Animated.spring(sealRotate, {
        toValue: 1,
        friction: 7,
        tension: 70,
        useNativeDriver: true,
      }),
      Animated.spring(haloScale, {
        toValue: 1,
        friction: 7,
        tension: 75,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(rippleScale, {
          toValue: 1.32,
          duration: 720,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rippleOpacity, {
          toValue: 0,
          duration: 720,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);

    const draw = Animated.timing(checkOffset, {
      toValue: 0,
      delay: 140,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });

    pop.start();
    draw.start();

    return () => {
      pop.stop();
      draw.stop();
    };
  }, [checkOffset, haloScale, rippleOpacity, rippleScale, sealRotate, sealScale]);

  const rotate = sealRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-14deg', '0deg'],
  });

  return (
    <View style={styles.wrap} accessible={false}>
      {/* Expanding scalloped ripple */}
      <Animated.View
        style={[
          styles.layer,
          { opacity: rippleOpacity, transform: [{ scale: rippleScale }] },
        ]}
      >
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Path d={HALO_SEAL} fill="none" stroke={colors.success} strokeWidth={1.8} />
        </Svg>
      </Animated.View>

      {/* Soft green scalloped halo */}
      <Animated.View style={[styles.layer, { transform: [{ scale: haloScale }] }]}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Path d={HALO_SEAL} fill={tags.success.bg} />
        </Svg>
      </Animated.View>

      {/* Solid emerald scalloped badge + animated checkmark */}
      <Animated.View
        style={[
          styles.layer,
          styles.shadow,
          { transform: [{ scale: sealScale }, { rotate }] },
        ]}
      >
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Path d={INNER_SEAL} fill={colors.success} />
          <AnimatedPath
            d="M31 42.5 L38.5 50 L53.5 34.5"
            stroke={colors.white}
            strokeWidth={3.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={CHECK_LENGTH}
            strokeDashoffset={checkOffset}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layer: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shadow: {
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 4,
  },
});
