import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { FONTFAMILY, FONTSIZE, SPACING } from '../../../../../theme/theme';
import { useTheme } from '../../../../../contexts/ThemeContext';

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
}

interface InteractiveBarChartProps {
  data: BarDatum[];
  height?: number;
  showValues?: boolean;
  showAvgLine?: boolean;
  selectedIndex?: number | null;
  onSelectBar?: (index: number) => void;
}

const InteractiveBarChart: React.FC<InteractiveBarChartProps> = ({
  data,
  height = 185,
  showValues = true,
  showAvgLine = false,
  selectedIndex: controlledSelected,
  onSelectBar,
}) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const [internalSelected, setInternalSelected] = useState<number | null>(null);
  const [width, setWidth] = useState(0);

  const selectedIndex =
    controlledSelected !== undefined ? controlledSelected : internalSelected;

  const handleLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  };

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const peakIndex = data.reduce(
    (best, d, i, arr) => (d.value > arr[best].value ? i : best),
    0,
  );
  const avgVal =
    data.length > 0
      ? data.reduce((sum, d) => sum + d.value, 0) / data.length
      : 0;

  const topPad = 20;
  const bottomPad = 24;
  const plotHeight = height - topPad - bottomPad;

  const handlePress = (index: number) => {
    if (onSelectBar) {
      onSelectBar(index);
    } else {
      setInternalSelected((prev) => (prev === index ? null : index));
    }
  };

  const count = data.length;
  const step = count > 0 && width > 0 ? width / count : 0;
  const barWidth = Math.max(4, Math.min(28, step * 0.56));
  const rx = Math.min(6, barWidth / 2);

  // Thin out x-axis labels if there are many bars (e.g. 30 days)
  const labelInterval = count > 14 ? Math.ceil(count / 6) : 1;

  return (
    <View style={styles.container} onLayout={handleLayout}>
      {width > 0 && count > 0 && (
        <View>
          <Svg width={width} height={height}>
            {/* Subtle baseline */}
            <Line
              x1={0}
              y1={topPad + plotHeight}
              x2={width}
              y2={topPad + plotHeight}
              stroke={COLORS.secondaryDarkGreyHex}
              strokeWidth={1}
            />

            {/* Optional dashed average line */}
            {showAvgLine && avgVal > 0 && (
              <Line
                x1={0}
                y1={topPad + plotHeight - (avgVal / maxVal) * plotHeight}
                x2={width}
                y2={topPad + plotHeight - (avgVal / maxVal) * plotHeight}
                stroke={COLORS.secondaryLightGreyHex}
                strokeWidth={1}
                strokeDasharray="4,4"
                opacity={0.55}
              />
            )}

            {data.map((item, i) => {
              const barH = item.value > 0 ? Math.max(4, (item.value / maxVal) * plotHeight) : 2;
              const x = i * step + (step - barWidth) / 2;
              const y = topPad + plotHeight - barH;
              const isSelected = selectedIndex === i;
              const isPeak = i === peakIndex && item.value > 0;
              const fill =
                item.value === 0
                  ? COLORS.secondaryDarkGreyHex
                  : isSelected || (selectedIndex == null && isPeak)
                  ? COLORS.primaryOrangeHex
                  : COLORS.primaryOrangeHex + '75';

              const showThisLabel =
                i === 0 || i === count - 1 || i % labelInterval === 0;

              return (
                <React.Fragment key={`${item.label}-${i}`}>
                  <Rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barH}
                    rx={rx}
                    ry={rx}
                    fill={fill}
                  />
                  {showValues &&
                    item.value > 0 &&
                    (count <= 10 || isSelected || (selectedIndex == null && isPeak)) && (
                      <SvgText
                        x={x + barWidth / 2}
                        y={Math.max(12, y - 5)}
                        fontSize={10}
                        fontFamily={FONTFAMILY.poppins_semibold}
                        fill={
                          isSelected || isPeak
                            ? COLORS.primaryOrangeHex
                            : COLORS.secondaryLightGreyHex
                        }
                        textAnchor="middle"
                      >
                        {item.value}
                      </SvgText>
                    )}
                  {showThisLabel && item.label ? (
                    <SvgText
                      x={x + barWidth / 2}
                      y={height - 6}
                      fontSize={10}
                      fontFamily={FONTFAMILY.poppins_regular}
                      fill={
                        isSelected
                          ? COLORS.primaryWhiteHex
                          : COLORS.secondaryLightGreyHex
                      }
                      textAnchor="middle"
                    >
                      {item.label}
                    </SvgText>
                  ) : null}
                </React.Fragment>
              );
            })}
          </Svg>

          {/* Invisible touch columns for effortless tapping */}
          <View style={[styles.touchLayer, { height: topPad + plotHeight }]}>
            {data.map((_, i) => (
              <TouchableOpacity
                key={i}
                style={{ flex: 1, height: '100%' }}
                onPress={() => handlePress(i)}
                activeOpacity={0.7}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

export default InteractiveBarChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    touchLayer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
    },
  });
