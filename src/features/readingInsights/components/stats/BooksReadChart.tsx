import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';
import { useStore } from '../../../../store/store';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import InteractiveBarChart from './charts/InteractiveBarChart';

interface BooksReadChartProps {
  timeFrame: string;
}

interface ChartPoint {
  label: string;
  count: number;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildLastWeekSkeleton(): { iso: string; label: string }[] {
  const result = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    result.push({
      iso: d.toISOString().split('T')[0],
      label: DAY_LABELS[d.getDay()],
    });
  }
  return result;
}

function buildLastMonthSkeleton(): { iso: string; label: string }[] {
  const result = [];
  const today = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    result.push({
      iso: d.toISOString().split('T')[0],
      label: `${d.getMonth() + 1}/${d.getDate()}`,
    });
  }
  return result;
}

const BooksReadChart: React.FC<BooksReadChartProps> = ({ timeFrame }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const userDetails = useStore((state) => state.userDetails);

  const [points, setPoints] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(false);
      try {
        const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const authHeader = { Authorization: `Bearer ${userDetails[0].accessToken}` };

        if (timeFrame === 'last-week' || timeFrame === 'last-month') {
          const skeleton =
            timeFrame === 'last-week'
              ? buildLastWeekSkeleton()
              : buildLastMonthSkeleton();

          const from = skeleton[0].iso;
          const to = skeleton[skeleton.length - 1].iso;
          const params = new URLSearchParams({ timezone: userTimezone, from, to, status: 'Read' });

          const response = await instance.get(
            `${requests.fetchBooksFinishedByDay}?${params.toString()}`,
            { headers: authHeader },
          );

          const raw: { date: string; count: number }[] = response.data?.data ?? [];
          const countMap = new Map(raw.map((r) => [r.date, r.count]));

          setPoints(skeleton.map((s) => ({ label: s.label, count: countMap.get(s.iso) ?? 0 })));
        } else {
          const params = new URLSearchParams({ timezone: userTimezone });
          const response = await instance.get(
            `${requests.fetchReadingOverview}?${params.toString()}`,
            { headers: authHeader },
          );

          const perMonth: { month: number; count: number }[] =
            response.data?.data?.booksPerMonth ?? [];
          setPoints(
            MONTH_LABELS.map((label, idx) => ({
              label,
              count: perMonth.find((m) => m.month === idx + 1)?.count ?? 0,
            })),
          );
        }
      } catch (e) {
        console.error('Failed to fetch books read:', e);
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

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Failed to load data.</Text>
      </View>
    );
  }

  const total = points.reduce((s, p) => s + p.count, 0);
  const avgLabel = timeFrame === 'last-week' || timeFrame === 'last-month' ? 'day' : 'month';
  const avg = points.length > 0 ? Math.round((total / points.length) * 10) / 10 : 0;

  return (
    <View style={styles.statContainer}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Books Finished</Text>
        <Text style={styles.subtitle}>
          {timeFrame === 'last-week' ? 'Last 7 Days' : timeFrame === 'last-month' ? 'Last 30 Days' : 'This Year'}
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryValue}>{total}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryValue}>{avg}</Text>
          <Text style={styles.summaryLabel}>Avg / {avgLabel}</Text>
        </View>
      </View>

      <InteractiveBarChart
        data={points.map((p) => ({ label: p.label, value: p.count }))}
        height={185}
      />
    </View>
  );
};

export default BooksReadChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    statContainer: {
      gap: SPACING.space_10,
    },
    centered: {
      paddingVertical: SPACING.space_30,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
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
    subtitle: {
      color: COLORS.secondaryLightGreyHex,
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
    },
    summaryRow: {
      flexDirection: 'row',
      gap: SPACING.space_8,
    },
    summaryBox: {
      flex: 1,
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_10,
      paddingVertical: SPACING.space_8,
      alignItems: 'center',
    },
    summaryValue: {
      color: COLORS.primaryOrangeHex,
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_16,
    },
    summaryLabel: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_10,
    },
  });
