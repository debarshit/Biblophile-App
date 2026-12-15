import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useChristmasUI } from './useChristmasUI';

/**
 * Small Santa hat SVG accent placed on the top-right corner of the app logo.
 */
export const FestiveLogoBadge: React.FC = () => {
  const { isActive } = useChristmasUI();

  if (!isActive) {
    return null;
  }

  return (
    <View style={styles.badgeContainer} pointerEvents="none">
      <Svg width={22} height={20} viewBox="0 0 24 22">
        {/* Hat body */}
        <Path
          d="M4 15 C5 8, 12 4, 19 6 C17 9, 17 12, 18 15 Z"
          fill="#D93838"
        />
        {/* Fluffy white trim */}
        <Path
          d="M2.5 15.5 C7 13.5, 14 13.5, 19 15.5 C19.5 17.5, 18.5 18.5, 16.5 18.5 L4.5 18.5 C2.5 18.5, 2 17, 2.5 15.5 Z"
          fill="#FFFFFF"
        />
        {/* Pom-pom */}
        <Circle cx={20} cy={7} r={2.8} fill="#FFFFFF" />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  badgeContainer: {
    position: 'absolute',
    top: -9,
    right: -10,
    transform: [{ rotate: '14deg' }],
    zIndex: 20,
  },
});