import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { CHRISTMAS_PALETTE } from './config';
import { useChristmasUI } from './useChristmasUI';

interface SnowflakeConfig {
  id: number;
  xPercent: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  drift: number;
}

const SNOWFLAKE_COUNT = 18;

const Snowflake: React.FC<{
  flake: SnowflakeConfig;
  screenWidth: number;
  screenHeight: number;
  color: string;
}> = ({ flake, screenWidth, screenHeight, color }) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(flake.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: flake.duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [flake.delay, flake.duration, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-20, screenHeight + 20],
  });

  const translateX = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, flake.drift, 0],
  });

  return (
    <Animated.View
      style={[
        styles.flake,
        {
          left: (flake.xPercent / 100) * screenWidth,
          width: flake.size,
          height: flake.size,
          borderRadius: flake.size / 2,
          backgroundColor: color,
          opacity: flake.opacity,
          transform: [{ translateY }, { translateX }],
        },
      ]}
    />
  );
};

/**
 * Subtle, non-interactive falling snow overlay for the Home screen.
 * Automatically disabled when OS Reduce Motion is enabled or seasonal UI is inactive.
 */
export const SnowOverlay: React.FC = () => {
  const { isActive, reduceMotion } = useChristmasUI();
  const { scheme } = useTheme();

  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

  const flakes = useMemo<SnowflakeConfig[]>(() => {
    return Array.from({ length: SNOWFLAKE_COUNT }, (_, idx) => {
      // Deterministic pseudo-random distribution so layout doesn't jump on re-render
      const seed = (idx * 37 + 13) % 100;
      return {
        id: idx,
        xPercent: (idx * (100 / SNOWFLAKE_COUNT) + (seed % 7)) % 98,
        size: 3 + (idx % 4) * 1.3,
        duration: 7500 + (seed % 5) * 1400,
        delay: (idx * 420) % 4500,
        opacity: 0.35 + (idx % 3) * 0.2,
        drift: (idx % 2 === 0 ? 1 : -1) * (8 + (idx % 3) * 5),
      };
    });
  }, []);

  if (!isActive || reduceMotion) {
    return null;
  }

  const snowColor = CHRISTMAS_PALETTE[scheme].snowColor;

  return (
    <View style={styles.container} pointerEvents="none">
      {flakes.map((flake) => (
        <Snowflake
          key={flake.id}
          flake={flake}
          screenWidth={screenWidth}
          screenHeight={screenHeight}
          color={snowColor}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...(StyleSheet.absoluteFill as object),
    zIndex: 5,
    overflow: 'hidden',
  },
  flake: {
    position: 'absolute',
    top: 0,
  },
});