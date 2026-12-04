import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';
import { useStore } from '../../../../store/store';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import { CHART_COLORS, timeFrameToFrom } from './charts/statsChartUtils';
import EmptyStatState from './EmptyStatState';

interface GenreBreakdownChartProps {
  timeFrame: string;
}

interface GenreItem {
  genreId: number;
  genreName: string;
  count: number;
}

const TOP_N = 6;

const GenreBreakdownChart: React.FC<GenreBreakdownChartProps> = ({ timeFrame }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const userDetails = useStore((state) => state.userDetails);

  const [genres, setGenres] = useState<GenreItem[]>([]);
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
          `${requests.fetchGenreStats}?${params.toString()}`,
          { headers: { Authorization: `Bearer ${userDetails[0].accessToken}` } },
        );

        const raw: GenreItem[] = response.data?.data?.items ?? [];
        setGenres(raw.filter((g) => g.count > 0));
      } catch (e) {
        console.error(e);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [timeFrame]);

  const processedGenres = useMemo(() => {
    const sorted = [...genres].sort((a, b) => b.count - a.count);
    const top = sorted.slice(0, TOP_N);
    const rest = sorted.slice(TOP_N);

    if (rest.length === 0) return top;

    const othersCount = rest.reduce((sum, g) => sum + g.count, 0);
    return [...top, { genreId: -1, genreName: 'Others', count: othersCount }];
  }, [genres]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primaryOrangeHex} />
      </View>
    );
  }

  if (error || processedGenres.length === 0) {
    return (
      <View style={styles.statContainer}>
        <Text style={styles.title}>Genres</Text>
        <EmptyStatState
          icon="pricetags-outline"
          variant="bars-horizontal"
          isError={Boolean(error)}
          title={error ? 'Could not load genres' : 'Your genre map is waiting'}
          subtitle={
            error
              ? 'Something went wrong while fetching your genre stats.'
              : 'Add books to your shelves to see which genres you gravitate toward.'
          }
        />
      </View>
    );
  }

  const total = processedGenres.reduce((s, g) => s + g.count, 0);
  const maxCount = Math.max(...processedGenres.map((g) => g.count), 1);

  return (
    <View style={styles.statContainer}>
      <Text style={styles.title}>Genres</Text>

      <View style={styles.list}>
        {processedGenres.map((g, i) => {
          const widthPct = (g.count / maxCount) * 100;
          const sharePct = total > 0 ? Math.round((g.count / total) * 100) : 0;
          const barColor = CHART_COLORS[i % CHART_COLORS.length];

          return (
            <View key={g.genreId} style={styles.row}>
              <View style={styles.labelRow}>
                <Text style={styles.genreName} numberOfLines={1}>
                  {g.genreName}
                </Text>
                <Text style={styles.genreMeta}>
                  {g.count} ({sharePct}%)
                </Text>
              </View>
              <View style={styles.barBg}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${widthPct}%`, backgroundColor: barColor },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default GenreBreakdownChart;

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
      paddingVertical: SPACING.space_12,
    },
    list: {
      gap: SPACING.space_10,
    },
    row: {
      gap: SPACING.space_4,
    },
    labelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    genreName: {
      flex: 1,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.primaryWhiteHex,
      marginRight: SPACING.space_8,
    },
    genreMeta: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
    },
    barBg: {
      height: 8,
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_8,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: BORDERRADIUS.radius_8,
    },
  });
