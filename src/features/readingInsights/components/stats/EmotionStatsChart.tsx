import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';
import DonutChart from './charts/DonutChart';
import { CHART_COLORS } from './charts/statsChartUtils';
import EmptyStatState from './EmptyStatState';

interface EmotionStatsChartProps {
  userAverageEmotions: any[];
  timeFrame: string;
}

const EmotionStatsChart: React.FC<EmotionStatsChartProps> = ({ userAverageEmotions }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  if (!Array.isArray(userAverageEmotions) || userAverageEmotions.length === 0) {
    return (
      <View style={styles.statContainer}>
        <Text style={styles.title}>Reading Emotions</Text>
        <EmptyStatState
          icon="happy-outline"
          variant="ring"
          title="No reading moods yet"
          subtitle="Tag how books make you feel when logging or reviewing to map your moods."
        />
      </View>
    );
  }

  const total = userAverageEmotions.reduce(
    (sum, item) => sum + item.EmotionCount,
    0,
  );

  const donutData = userAverageEmotions.map((item, index) => {
    const pct = total > 0 ? Math.round((item.EmotionCount / total) * 100) : 0;
    return {
      label: item.Emotion,
      value: item.EmotionCount,
      color: CHART_COLORS[index % CHART_COLORS.length],
      sublabel: `${pct}%`,
    };
  });

  const topEmotion = userAverageEmotions[0]?.Emotion ?? 'Mood';

  return (
    <View style={styles.statContainer}>
      <Text style={styles.title}>Reading Emotions</Text>
      <DonutChart
        data={donutData}
        size={156}
        strokeWidth={22}
        centerValue={topEmotion}
        centerLabel="Top Mood"
      />
    </View>
  );
};

export default EmotionStatsChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    statContainer: {
      gap: SPACING.space_12,
    },
    title: {
      color: COLORS.primaryWhiteHex,
      fontSize: FONTSIZE.size_16,
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    emptyText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      textAlign: 'center',
      paddingVertical: SPACING.space_16,
    },
  });
