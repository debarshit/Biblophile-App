import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';
import { useStore } from '../../../../store/store';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import StackedRatioBar from './charts/StackedRatioBar';
import { timeFrameToFrom } from './charts/statsChartUtils';
import EmptyStatState from './EmptyStatState';

interface FormatBreakdownChartProps {
  timeFrame: string;
}

interface FormatItem {
  format: string;
  count: number;
  color: string;
  icon: string;
}

const FORMAT_META: Record<string, { color: string; icon: string }> = {
  paperback: { color: '#FF7E5F', icon: '📖' },
  ebook: { color: '#42D1D1', icon: '📱' },
  hardcover: { color: '#FFBC42', icon: '📕' },
  audiobook: { color: '#9C4DD4', icon: '🎧' },
};

const FORMAT_LABELS: Record<string, string> = {
  paperback: 'Paperback',
  ebook: 'Ebook',
  hardcover: 'Hardcover',
  audiobook: 'Audiobook',
};

const FormatBreakdownChart: React.FC<FormatBreakdownChartProps> = ({ timeFrame }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const userDetails = useStore((state) => state.userDetails);

  const [formats, setFormats] = useState<FormatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(false);
      try {
        const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const from = timeFrameToFrom(timeFrame);
        const params = new URLSearchParams({ timezone: userTimezone });
        if (from) params.set('from', from);

        const response = await instance.get(
          `${requests.fetchFormatStats}?${params.toString()}`,
          { headers: { Authorization: `Bearer ${userDetails[0].accessToken}` } },
        );

        const raw: { format: string; count: number }[] = response.data?.data?.items ?? [];
        const mapped: FormatItem[] = raw
          .filter((r) => r.count > 0)
          .map((r) => ({
            format: FORMAT_LABELS[r.format] ?? r.format,
            count: r.count,
            color: FORMAT_META[r.format]?.color ?? '#888888',
            icon: FORMAT_META[r.format]?.icon ?? '📚',
          }));
        setFormats(mapped);
      } catch (e) {
        console.error('Failed to fetch format stats:', e);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [timeFrame]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primaryOrangeHex} />
      </View>
    );
  }

  if (error || formats.length === 0) {
    return (
      <View style={styles.statContainer}>
        <Text style={styles.title}>Formats</Text>
        <EmptyStatState
          icon="layers-outline"
          variant="pills"
          isError={Boolean(error)}
          title={error ? 'Could not load formats' : 'No format breakdown yet'}
          subtitle={
            error
              ? 'Something went wrong while fetching your format stats.'
              : 'Track whether you read in print, ebook, or audio to see your mix.'
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.statContainer}>
      <Text style={styles.title}>Formats</Text>
      <StackedRatioBar
        items={formats.map((f) => ({
          label: f.format,
          count: f.count,
          color: f.color,
          icon: f.icon,
        }))}
      />
    </View>
  );
};

export default FormatBreakdownChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    statContainer: {
      gap: SPACING.space_12,
    },
    centered: {
      paddingVertical: SPACING.space_24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      textAlign: 'center',
      paddingVertical: SPACING.space_12,
    },
    title: {
      color: COLORS.primaryWhiteHex,
      fontSize: FONTSIZE.size_16,
      fontFamily: FONTFAMILY.poppins_semibold,
    },
  });
