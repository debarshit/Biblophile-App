import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { FONTFAMILY, FONTSIZE, SPACING } from '../../../../../theme/theme';
import { useTheme } from '../../../../../contexts/ThemeContext';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
  sublabel?: string;
}

interface DonutChartProps {
  data: DonutSegment[];
  size?: number;
  strokeWidth?: number;
  centerValue?: string | number;
  centerLabel?: string;
  showPercentages?: boolean;
}

const DonutChart: React.FC<DonutChartProps> = ({
  data,
  size = 156,
  strokeWidth = 22,
  centerValue,
  centerLabel = 'Total',
  showPercentages = true,
}) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let cumulativePercent = 0;

  const selectedItem = selectedIndex !== null ? data[selectedIndex] : null;
  const displayCenterValue = selectedItem
    ? selectedItem.value
    : centerValue ?? total;
  const displayCenterLabel = selectedItem ? selectedItem.label : centerLabel;

  return (
    <View style={styles.container}>
      <View style={[styles.svgWrap, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${center}, ${center}`}>
            {total === 0 ? (
              <Circle
                cx={center}
                cy={center}
                r={radius}
                stroke={COLORS.secondaryDarkGreyHex}
                strokeWidth={strokeWidth}
                fill="transparent"
              />
            ) : (
              data.map((segment, index) => {
                const percent = segment.value / total;
                const strokeDasharray = `${percent * circumference} ${circumference}`;
                const strokeDashoffset = -cumulativePercent * circumference;
                cumulativePercent += percent;
                const isSelected = selectedIndex === index;

                return (
                  <Circle
                    key={`${segment.label}-${index}`}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={segment.color}
                    strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="butt"
                    fill="transparent"
                    opacity={selectedIndex === null || isSelected ? 1 : 0.45}
                    onPress={() =>
                      setSelectedIndex((prev) => (prev === index ? null : index))
                    }
                  />
                );
              })
            )}
          </G>
        </Svg>
        <View style={styles.centerOverlay} pointerEvents="none">
          <Text
            style={styles.centerValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {displayCenterValue}
          </Text>
          <Text style={styles.centerLabel} numberOfLines={1}>
            {displayCenterLabel}
          </Text>
        </View>
      </View>

      <View style={styles.legend}>
        {data.map((item, index) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          const isSelected = selectedIndex === index;
          return (
            <TouchableOpacity
              key={`${item.label}-${index}`}
              style={[styles.legendRow, isSelected && styles.legendRowActive]}
              onPress={() =>
                setSelectedIndex((prev) => (prev === index ? null : index))
              }
              activeOpacity={0.75}
            >
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={styles.legendLabel} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={styles.legendValue}>
                {item.sublabel ??
                  (showPercentages ? `${pct}% · ${item.value}` : `${item.value}`)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

export default DonutChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_16,
    },
    svgWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerOverlay: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.space_12,
    },
    centerValue: {
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_20,
      color: COLORS.primaryWhiteHex,
    },
    centerLabel: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_10,
      color: COLORS.secondaryLightGreyHex,
      maxWidth: 80,
      textAlign: 'center',
    },
    legend: {
      flex: 1,
      gap: SPACING.space_8,
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_8,
      paddingVertical: 2,
    },
    legendRowActive: {
      opacity: 1,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    legendLabel: {
      flex: 1,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.primaryWhiteHex,
    },
    legendValue: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
    },
  });
