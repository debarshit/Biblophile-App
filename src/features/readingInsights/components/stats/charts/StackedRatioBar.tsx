import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../../../../theme/theme';
import { useTheme } from '../../../../../contexts/ThemeContext';

export interface RatioSegment {
  label: string;
  count: number;
  color: string;
  icon?: string;
}

interface StackedRatioBarProps {
  items: RatioSegment[];
  unit?: string;
}

const StackedRatioBar: React.FC<StackedRatioBarProps> = ({ items, unit = 'books' }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <View style={styles.container}>
      <View style={styles.barTrack}>
        {items.map((item, idx) => {
          const pct = total > 0 ? (item.count / total) * 100 : 0;
          if (pct <= 0) return null;
          return (
            <View
              key={`${item.label}-${idx}`}
              style={{
                width: `${pct}%`,
                height: '100%',
                backgroundColor: item.color,
              }}
            />
          );
        })}
      </View>

      <View style={styles.legendGrid}>
        {items.map((item, idx) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <View key={`${item.label}-${idx}`} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={styles.label}>
                {item.icon ? `${item.icon} ` : ''}
                {item.label}
              </Text>
              <Text style={styles.meta}>
                {pct}% ({item.count} {item.count === 1 && unit === 'books' ? 'book' : unit})
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default StackedRatioBar;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    container: {
      gap: SPACING.space_12,
    },
    barTrack: {
      height: 16,
      borderRadius: BORDERRADIUS.radius_8,
      backgroundColor: COLORS.secondaryDarkGreyHex,
      flexDirection: 'row',
      overflow: 'hidden',
      gap: 2,
    },
    legendGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.space_10,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.secondaryDarkGreyHex,
      paddingVertical: SPACING.space_4,
      paddingHorizontal: SPACING.space_10,
      borderRadius: BORDERRADIUS.radius_10,
      gap: SPACING.space_4,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    label: {
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.primaryWhiteHex,
    },
    meta: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_10,
      color: COLORS.secondaryLightGreyHex,
    },
  });
