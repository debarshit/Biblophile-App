import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { AntDesign } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';
import { shareToplatform } from '../../../../utils/share';
import StatsStoryTemplate from '../../../../components/StatsStoryTemplate';
import DonutChart from './charts/DonutChart';
import { CHART_COLORS } from './charts/statsChartUtils';
import EmptyStatState from './EmptyStatState';

interface ProgressStatsChartProps {
  readingStatusData: any[];
}

const ProgressStatsChart: React.FC<ProgressStatsChartProps> = ({ readingStatusData }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const [isSharing, setIsSharing] = useState(false);
  const storyRef = useRef<View>(null);

  if (!Array.isArray(readingStatusData) || readingStatusData.length === 0) {
    return (
      <View style={styles.statContainer}>
        <Text style={styles.title}>Reading Progress</Text>
        <EmptyStatState
          icon="pie-chart-outline"
          variant="ring"
          title="No shelf progress yet"
          subtitle="Start tracking books as Currently Reading, Finished, or Want to Read."
        />
      </View>
    );
  }

  const statusCounts = readingStatusData.reduce((acc: Record<string, number>, book: any) => {
    acc[book.status] = (acc[book.status] || 0) + 1;
    return acc;
  }, {});

  const sortedData = Object.keys(statusCounts)
    .map((key) => ({ name: key, value: statusCounts[key] }))
    .sort((a, b) => b.value - a.value);

  const donutData = sortedData.map((item, index) => ({
    label: item.name,
    value: item.value,
    color: CHART_COLORS[index % CHART_COLORS.length],
    sublabel: `${item.value} ${item.value === 1 ? 'book' : 'books'}`,
  }));

  const handleShare = async () => {
    if (!storyRef.current) return;
    try {
      setIsSharing(true);
      await new Promise((res) => requestAnimationFrame(res));

      const uri = await captureRef(storyRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });

      await shareToplatform({
        platform: 'instagram-stories',
        content: {
          title: 'My Reading Progress',
          message: '',
          image: uri,
        },
        screenshotRef: storyRef,
      });
    } catch (err) {
      console.error('Share failed:', err);
    } finally {
      setIsSharing(false);
    }
  };

  const chartContent = (
    <View style={styles.contentWrap}>
      <DonutChart
        data={donutData}
        size={156}
        strokeWidth={22}
        centerLabel="Books"
      />
    </View>
  );

  return (
    <View style={styles.statContainer}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Reading Progress</Text>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          disabled={isSharing}
        >
          <AntDesign name="share-alt" size={14} color={COLORS.primaryOrangeHex} />
          <Text style={styles.shareButtonText}>
            {isSharing ? 'Capturing…' : 'Share'}
          </Text>
        </TouchableOpacity>
      </View>

      {chartContent}

      <View style={styles.offscreen}>
        <StatsStoryTemplate
          ref={storyRef}
          title="My Reading Progress"
          subtitle="All Books"
        >
          <Text style={styles.title}>Reading Progress</Text>
          {chartContent}
        </StatsStoryTemplate>
      </View>
    </View>
  );
};

export default ProgressStatsChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    statContainer: {
      gap: SPACING.space_12,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      color: COLORS.primaryWhiteHex,
      fontSize: FONTSIZE.size_16,
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    contentWrap: {
      paddingVertical: SPACING.space_4,
    },
    shareButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: SPACING.space_10,
      paddingVertical: SPACING.space_4,
      borderRadius: BORDERRADIUS.radius_20,
      backgroundColor: COLORS.secondaryDarkGreyHex,
    },
    shareButtonText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.primaryOrangeHex,
    },
    emptyText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      textAlign: 'center',
      paddingVertical: SPACING.space_16,
    },
    offscreen: {
      position: 'absolute',
      left: -9999,
      top: 0,
    },
  });
