import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../theme/theme';
import { useStore } from '../../../store/store';
import instance from '../../../services/axios';
import requests from '../../../services/requests';
import ReadingGoals from '../components/stats/ReadingGoals';
import HeaderBar from '../../../components/HeaderBar';
import { useAnalytics } from '../../../utils/analytics';
import StreakCalendarView from '../components/stats/StreakCalendarView';
import StreakAchievements from '../components/stats/StreakAchievements';
import { useStreak } from '../../../hooks/useStreak';
import ReminderSection from '../components/stats/ReminderSection';
import TimeFramePicker from '../components/stats/TimeFramePicker';
import StatsOverviewBento from '../components/stats/StatsOverviewBento';
import PageStatsChart from '../components/stats/PageStatsChart';
import EmotionStatsChart from '../components/stats/EmotionStatsChart';
import ProgressStatsChart from '../components/stats/ProgressStatsChart';
import GenreBreakdownChart from '../components/stats/GenreBreakdownChart';
import RatingsDistributionChart from '../components/stats/RatingsDistributionChart';
import TopAuthorsChart from '../components/stats/TopAuthorsChart';
import FormatBreakdownChart from '../components/stats/FormatBreakdownChart';
import PublicationYearChart from '../components/stats/PublicationYearChart';
import BookAttributesChart from '../components/stats/BookAttributesChart';
import ReaderDNAShareModal from '../components/stats/ReaderDNAShareModal';
import { useTheme } from '../../../contexts/ThemeContext';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

const CHART_SECTIONS = [
  { key: 'pages', label: 'Pages' },
  { key: 'progress', label: 'Progress' },
  { key: 'emotions', label: 'Emotions' },
  { key: 'genres', label: 'Genres' },
  { key: 'ratings', label: 'Ratings' },
  { key: 'authors', label: 'Authors' },
  { key: 'format', label: 'Format' },
  { key: 'era', label: 'Era' },
  { key: 'type', label: 'Type' },
] as const;

type ChartKey = typeof CHART_SECTIONS[number]['key'];

const StatScreen = () => {
  const [pagesRead, setPagesRead] = useState<any[]>([]);
  const [userAverageEmotions, setUserAverageEmotions] = useState<any[]>([]);
  const [readingStatusData, setReadingStatusData] = useState<any[]>([]);
  const [overview, setOverview] = useState({
    year: new Date().getFullYear(),
    totalBooks: 0,
    totalPages: 0,
  });
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [timeFrame, setTimeFrame] = useState('last-week');
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [dnaModalVisible, setDnaModalVisible] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);
  const chartPositions = useRef<Record<string, number>>({});
  const [analyticsOffsetY, setAnalyticsOffsetY] = useState(0);

  const navigation = useNavigation<any>();
  const userDetails = useStore((state) => state.userDetails);
  const { currentStreak, maxStreak, streakFreezes } = useStreak(userDetails[0]?.accessToken);
  const analytics = useAnalytics();
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  const fetchOverview = async () => {
    setOverviewLoading(true);
    try {
      const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const params = new URLSearchParams({ timezone: userTimezone });
      const response = await instance.get(
        `${requests.fetchReadingOverview}?${params.toString()}`,
        { headers: { Authorization: `Bearer ${userDetails[0].accessToken}` } },
      );
      const data = response.data?.data;
      if (data) {
        setOverview({
          year: data.year ?? new Date().getFullYear(),
          totalBooks: data.totalBooks ?? 0,
          totalPages: data.totalPages ?? 0,
        });
      }
    } catch (error) {
      console.error('Failed to fetch reading overview:', error);
    } finally {
      setOverviewLoading(false);
    }
  };

  const fetchPagesRead = async () => {
    try {
      const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await instance(
        `${requests.fetchPagesRead}?${userDetails[0].userId}&timeFrame=${timeFrame}&timezone=${userTimezone}`,
        { headers: { Authorization: `Bearer ${userDetails[0].accessToken}` } },
      );
      if (Array.isArray(response.data.data)) setPagesRead(response.data.data);
    } catch (error) {
      console.error('Failed to fetch pages read:', error);
    }
  };

  const fetchAverageEmotionsByUser = async () => {
    try {
      const response = await instance.get(
        `${requests.fetchAverageEmotionsByUser}${userDetails[0].userId}&timeFrame=${timeFrame}`,
      );
      setUserAverageEmotions(response.data.data.topEmotions);
    } catch (error) {
      console.error('Failed to fetch user emotions:', error);
    }
  };

  const fetchUserBooks = async () => {
    try {
      const response = await instance.get(requests.fetchUserBooks, {
        params: { userId: userDetails[0].userId, timeFrame: 'all-time' },
        headers: { Authorization: `Bearer ${userDetails[0].accessToken}` },
      });
      const books = response.data.data.userBooks;
      if (Array.isArray(books)) setReadingStatusData(books);
    } catch (error) {
      console.error('Failed to fetch user books:', error);
    }
  };

  const getPreviousMonth = () => {
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const monthName = prevMonthDate.toLocaleString('default', { month: 'long' });
    const monthNumber = prevMonthDate.toLocaleString('default', { month: 'numeric' });
    const year = prevMonthDate.getFullYear();

    return { monthName, monthNumber, year };
  };

  useEffect(() => {
    fetchOverview();
    fetchUserBooks();
  }, []);

  useEffect(() => {
    setUserAverageEmotions([]);
    fetchPagesRead();
    fetchAverageEmotionsByUser();
  }, [timeFrame]);

  const navigateToMonthlyWrap = () => {
    const { monthNumber, monthName, year } = getPreviousMonth();
    navigation.navigate('MonthlyWrap', { monthNumber, monthName, year });
  };

  const handleJumpToChart = (key: ChartKey) => {
    const relativeY = chartPositions.current[key];
    if (relativeY !== undefined && scrollViewRef.current) {
      scrollViewRef.current.scrollTo({
        y: Math.max(0, analyticsOffsetY + relativeY - SPACING.space_12),
        animated: true,
      });
    }
  };

  const registerChartPosition = (key: ChartKey, y: number) => {
    chartPositions.current[key] = y;
  };

  const { monthName } = getPreviousMonth();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <HeaderBar showBackButton={true} title="Stats" />

        {/* ── 1. Hero KPI Bento ── */}
        <StatsOverviewBento
          year={overview.year}
          totalBooks={overview.totalBooks}
          totalPages={overview.totalPages}
          loading={overviewLoading}
        />

        {/* ── 2. Compact Reading Goal ── */}
        <View style={styles.section}>
          <ReadingGoals />
        </View>

        {/* ── 3. Streaks & Collapsible Calendar ── */}
        <View style={styles.section}>
          <StreakAchievements
            maxStreak={maxStreak}
            currentStreak={currentStreak}
            streakFreezes={streakFreezes}
          />
          <TouchableOpacity
            style={styles.calendarToggle}
            onPress={() => setCalendarExpanded((prev) => !prev)}
            activeOpacity={0.8}
          >
            <View style={styles.calendarToggleLeft}>
              <Ionicons name="calendar-outline" size={16} color={COLORS.primaryOrangeHex} />
              <Text style={styles.calendarToggleText}>
                {calendarExpanded ? 'Hide Reading Calendar' : 'View Reading Calendar'}
              </Text>
            </View>
            <Ionicons
              name={calendarExpanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={COLORS.secondaryLightGreyHex}
            />
          </TouchableOpacity>
          {calendarExpanded && <StreakCalendarView />}
        </View>

        {/* ── 4. Reading Analytics (Vertical Scrollable Stack) ── */}
        <View
          style={styles.analyticsSection}
          onLayout={(e) => setAnalyticsOffsetY(e.nativeEvent.layout.y)}
        >
          <View style={styles.analyticsHeader}>
            <Text style={styles.sectionTitle}>Reading Analytics</Text>
            <TimeFramePicker timeFrame={timeFrame} setTimeFrame={setTimeFrame} />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jumpBar}
          >
            {CHART_SECTIONS.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.jumpPill}
                onPress={() => handleJumpToChart(item.key)}
                activeOpacity={0.75}
              >
                <Text style={styles.jumpPillText}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('pages', e.nativeEvent.layout.y)}
          >
            <PageStatsChart
              pagesRead={pagesRead}
              timeFrame={timeFrame}
              userDetails={userDetails}
              fetchPagesRead={fetchPagesRead}
              analytics={analytics}
            />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('progress', e.nativeEvent.layout.y)}
          >
            <ProgressStatsChart readingStatusData={readingStatusData} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('emotions', e.nativeEvent.layout.y)}
          >
            <EmotionStatsChart userAverageEmotions={userAverageEmotions} timeFrame={timeFrame} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('genres', e.nativeEvent.layout.y)}
          >
            <GenreBreakdownChart timeFrame={timeFrame} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('ratings', e.nativeEvent.layout.y)}
          >
            <RatingsDistributionChart timeFrame={timeFrame} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('authors', e.nativeEvent.layout.y)}
          >
            <TopAuthorsChart timeFrame={timeFrame} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('format', e.nativeEvent.layout.y)}
          >
            <FormatBreakdownChart timeFrame={timeFrame} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('era', e.nativeEvent.layout.y)}
          >
            <PublicationYearChart timeFrame={timeFrame} />
          </View>

          <View
            style={styles.chartCard}
            onLayout={(e) => registerChartPosition('type', e.nativeEvent.layout.y)}
          >
            <BookAttributesChart timeFrame={timeFrame} />
          </View>
        </View>

        {/* ── 5. Highlights & Identity (De-emphasized 2-Col Row) ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Highlights</Text>
          <View style={styles.highlightsRow}>
            <TouchableOpacity
              style={styles.highlightCard}
              onPress={navigateToMonthlyWrap}
              activeOpacity={0.85}
            >
              <View style={styles.highlightIconCircle}>
                <Ionicons name="sparkles-outline" size={18} color={COLORS.primaryOrangeHex} />
              </View>
              <View style={styles.highlightTextWrap}>
                <Text style={styles.highlightTitle} numberOfLines={1}>
                  {monthName} Wrap
                </Text>
                <Text style={styles.highlightSubtitle} numberOfLines={1}>
                  Monthly recap
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.secondaryLightGreyHex} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.highlightCard}
              onPress={() => setDnaModalVisible(true)}
              activeOpacity={0.85}
            >
              <View style={styles.highlightIconCircle}>
                <Ionicons name="finger-print-outline" size={18} color={COLORS.primaryOrangeHex} />
              </View>
              <View style={styles.highlightTextWrap}>
                <Text style={styles.highlightTitle} numberOfLines={1}>
                  Reader DNA
                </Text>
                <Text style={styles.highlightSubtitle} numberOfLines={1}>
                  Share taste card
                </Text>
              </View>
              <Feather name="share-2" size={14} color={COLORS.secondaryLightGreyHex} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── 6. Reading Tips ── */}
        <View style={styles.section}>
          <ReminderSection />
        </View>

        <ReaderDNAShareModal
          visible={dnaModalVisible}
          onClose={() => setDnaModalVisible(false)}
          emotions={userAverageEmotions}
          userBooks={readingStatusData}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

export default StatScreen;

const createStyles = (COLORS: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primaryBlackHex,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.space_16,
    paddingBottom: SPACING.space_30,
  },
  section: {
    marginTop: SPACING.space_12,
  },
  analyticsSection: {
    marginTop: SPACING.space_20,
  },
  analyticsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.space_10,
  },
  sectionTitle: {
    fontSize: FONTSIZE.size_16,
    fontFamily: FONTFAMILY.poppins_semibold,
    color: COLORS.primaryWhiteHex,
  },
  jumpBar: {
    flexDirection: 'row',
    gap: SPACING.space_8,
    paddingBottom: SPACING.space_12,
  },
  jumpPill: {
    backgroundColor: COLORS.primaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_20,
    paddingVertical: SPACING.space_4,
    paddingHorizontal: SPACING.space_12,
    borderWidth: 1,
    borderColor: COLORS.secondaryDarkGreyHex,
  },
  jumpPillText: {
    fontSize: FONTSIZE.size_12,
    fontFamily: FONTFAMILY.poppins_medium,
    color: COLORS.secondaryLightGreyHex,
  },
  chartCard: {
    marginBottom: SPACING.space_12,
    backgroundColor: COLORS.primaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_15,
    padding: SPACING.space_12,
    borderWidth: 1,
    borderColor: COLORS.secondaryDarkGreyHex,
    overflow: 'hidden',
  },
  calendarToggle: {
    marginTop: SPACING.space_8,
    backgroundColor: COLORS.primaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_10,
    paddingVertical: SPACING.space_10,
    paddingHorizontal: SPACING.space_12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.secondaryDarkGreyHex,
  },
  calendarToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.space_8,
  },
  calendarToggleText: {
    fontSize: FONTSIZE.size_12,
    fontFamily: FONTFAMILY.poppins_medium,
    color: COLORS.primaryWhiteHex,
  },
  highlightsRow: {
    flexDirection: 'row',
    gap: SPACING.space_10,
    marginTop: SPACING.space_8,
  },
  highlightCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_15,
    padding: SPACING.space_12,
    borderWidth: 1,
    borderColor: COLORS.secondaryDarkGreyHex,
    gap: SPACING.space_8,
  },
  highlightIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primaryOrangeHex + '1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightTextWrap: {
    flex: 1,
  },
  highlightTitle: {
    fontSize: FONTSIZE.size_12,
    fontFamily: FONTFAMILY.poppins_semibold,
    color: COLORS.primaryWhiteHex,
  },
  highlightSubtitle: {
    fontSize: FONTSIZE.size_10,
    fontFamily: FONTFAMILY.poppins_regular,
    color: COLORS.secondaryLightGreyHex,
  },
});
