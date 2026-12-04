import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';
import { useStore } from '../../../../store/store';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import InteractiveBarChart from './charts/InteractiveBarChart';
import { timeFrameToFrom } from './charts/statsChartUtils';
import EmptyStatState from './EmptyStatState';

interface PublicationYearChartProps {
  timeFrame: string;
}

interface ScatterPoint {
  publicationYear: number;
  readYear: number;
  count: number;
}

interface DecadeBucket {
  decade: string;
  count: number;
  startYear: number;
}

// Map a publication year → decade label
function getDecadeLabel(year: number): string {
  if (year < 1950) return 'Pre-1950';
  const decadeStart = Math.floor(year / 10) * 10;
  return `${decadeStart}s`;
}

// Collapse scatter points into decade buckets, sorted chronologically
function buildDecadeBuckets(points: ScatterPoint[]): DecadeBucket[] {
  const map = new Map<string, DecadeBucket>();

  for (const p of points) {
    const label = getDecadeLabel(p.publicationYear);
    const startYear = label === 'Pre-1950' ? 0 : parseInt(label, 10);
    const existing = map.get(label);
    if (existing) {
      existing.count += p.count;
    } else {
      map.set(label, { decade: label, count: p.count, startYear });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.startYear - b.startYear);
}

const PublicationYearChart: React.FC<PublicationYearChartProps> = ({ timeFrame }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  const userDetails = useStore((state) => state.userDetails);

  const [points, setPoints] = useState<ScatterPoint[]>([]);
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
          `${requests.fetchPublicationVsReadStats}?${params.toString()}`,
          { headers: { Authorization: `Bearer ${userDetails[0].accessToken}` } },
        );

        const raw: ScatterPoint[] = response.data?.data?.points ?? [];
        setPoints(raw);
      } catch (e) {
        console.error('Failed to fetch publication vs read stats:', e);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [timeFrame]);

  const buckets = useMemo(() => buildDecadeBuckets(points), [points]);

  // Quick stats derived from raw scatter points
  const { oldest, newest, avgYear } = useMemo(() => {
    if (!points.length) return { oldest: '—', newest: '—', avgYear: '—' };
    const years = points.map(p => p.publicationYear);
    const total = points.reduce((sum, p) => sum + p.publicationYear * p.count, 0);
    const totalCount = points.reduce((sum, p) => sum + p.count, 0);
    return {
      oldest:  Math.min(...years).toString(),
      newest:  Math.max(...years).toString(),
      avgYear: totalCount ? Math.round(total / totalCount).toString() : '—',
    };
  }, [points]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primaryOrangeHex} />
      </View>
    );
  }

  if (error || !points.length) {
    return (
      <View style={styles.statContainer}>
        <Text style={styles.title}>Publication Era</Text>
        <EmptyStatState
          icon="time-outline"
          variant="bars-vertical"
          isError={Boolean(error)}
          title={error ? 'Could not load eras' : 'No publication eras yet'}
          subtitle={
            error
              ? 'Something went wrong while fetching publication year data.'
              : 'Add books to your shelf to discover which decades you read from most.'
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.statContainer}>
      <Text style={styles.title}>Publication Era</Text>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{oldest}</Text>
          <Text style={styles.statLabel}>Oldest Read</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statValue, styles.avgValue]}>{avgYear}</Text>
          <Text style={[styles.statLabel, styles.avgLabel]}>Avg Year</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{newest}</Text>
          <Text style={styles.statLabel}>Newest Read</Text>
        </View>
      </View>

      <View style={styles.card}>
        <InteractiveBarChart
          data={buckets.map((b) => ({ label: b.decade, value: b.count }))}
          height={185}
        />
        <Text style={styles.chartCaption}>Books read, grouped by publication decade</Text>
      </View>
    </View>
  );
};

export default PublicationYearChart;

const createStyles = (COLORS: any) => StyleSheet.create({
  statContainer: {
    backgroundColor: 'transparent',
    borderRadius: BORDERRADIUS.radius_8,
    padding: SPACING.space_8,
  },
  centered: {
    paddingVertical: SPACING.space_36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: FONTSIZE.size_14,
    fontFamily: FONTFAMILY.poppins_regular,
    color: COLORS.secondaryLightGreyHex,
    textAlign: 'center',
  },
  title: {
    fontSize: FONTSIZE.size_24,
    fontFamily: FONTFAMILY.poppins_bold,
    color: COLORS.primaryWhiteHex,
    marginBottom: SPACING.space_12,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.space_12,
    gap: SPACING.space_8,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.primaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    padding: SPACING.space_12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: FONTSIZE.size_20,
    fontFamily: FONTFAMILY.poppins_bold,
    color: '#FFBC42',
  },
  avgValue: {
    color: COLORS.primaryOrangeHex,
  },
  statLabel: {
    fontSize: FONTSIZE.size_10,
    fontFamily: FONTFAMILY.poppins_regular,
    color: COLORS.secondaryLightGreyHex,
    textAlign: 'center',
  },
  avgLabel: {
    color: COLORS.primaryOrangeHex,
  },
  card: {
    backgroundColor: COLORS.primaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    padding: SPACING.space_12,
    alignItems: 'center',
  },
  chartCaption: {
    marginTop: SPACING.space_8,
    fontSize: FONTSIZE.size_12,
    fontFamily: FONTFAMILY.poppins_regular,
    color: COLORS.secondaryLightGreyHex,
    textAlign: 'center',
  },
});