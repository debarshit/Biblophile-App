import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { Calendar, DateData } from 'react-native-calendars';
import { Ionicons } from '@expo/vector-icons';
import instance from '../../../../services/axios';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../../../theme/theme';
import { useStore } from '../../../../store/store';
import requests from '../../../../services/requests';
import { useTheme } from '../../../../contexts/ThemeContext';

type DayType = 'streak' | 'freeze';

interface MarkedDayData {
  type: DayType;
}

const getFormattedMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const shiftDateString = (dateStr: string, deltaDays: number): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

const StreakCalendarView = () => {
  const userDetails = useStore((state) => state.userDetails);
  const userId = userDetails[0]?.userId;
  const accessToken = userDetails[0]?.accessToken;

  const initialMonth = useMemo(() => getFormattedMonth(new Date()), []);
  const initialDate = useMemo(() => `${initialMonth}-01`, [initialMonth]);

  const [currentMonth, setCurrentMonth] = useState<string>(initialMonth);
  const [markedDaysMap, setMarkedDaysMap] = useState<Record<string, MarkedDayData>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const monthCacheRef = useRef<Record<string, Record<string, MarkedDayData>>>({});
  const latestMonthRef = useRef<string>(initialMonth);

  const { COLORS, scheme } = useTheme();
  const styles = useMemo(() => createStyles(COLORS, scheme), [COLORS, scheme]);

  const fetchStreakData = useCallback(
    async (month: string) => {
      if (!userId || !month) return;

      latestMonthRef.current = month;
      const hasCached = Boolean(monthCacheRef.current[month]);
      if (!hasCached) {
        setIsLoading(true);
      }
      setError(null);

      try {
        const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const response = await instance(
          `${requests.fetchReadingStreakLogs}?timezone=${userTimeZone}&month=${month}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        if (latestMonthRef.current !== month) return;

        const payload = response.data;
        const monthMap: Record<string, MarkedDayData> = {};

        if (payload?.data?.dates) {
          payload.data.dates.forEach((item: string | { date: string; type?: string }) => {
            const dateStr = typeof item === 'string' ? item : item.date;
            const isFreeze = typeof item === 'object' && item.type === 'freeze';
            monthMap[dateStr] = { type: isFreeze ? 'freeze' : 'streak' };
          });
        }

        monthCacheRef.current[month] = monthMap;
        setMarkedDaysMap((prev) => ({
          ...prev,
          ...monthMap,
        }));
      } catch (err) {
        if (latestMonthRef.current !== month) return;
        console.error('Error fetching streak data:', err);
        setError('Failed to load streak data');
      } finally {
        if (latestMonthRef.current === month) {
          setIsLoading(false);
        }
      }
    },
    [userId, accessToken],
  );

  useEffect(() => {
    if (currentMonth && userId) {
      fetchStreakData(currentMonth);
    }
  }, [currentMonth, userId, fetchStreakData]);

  const handleMonthChange = useCallback((monthData: DateData) => {
    const newMonth = `${monthData.year}-${String(monthData.month).padStart(2, '0')}`;
    setCurrentMonth((prev) => (prev === newMonth ? prev : newMonth));
  }, []);

  const monthCounts = useMemo(() => {
    let streakCount = 0;
    let freezeCount = 0;
    Object.entries(markedDaysMap).forEach(([dateStr, info]) => {
      if (dateStr.startsWith(currentMonth)) {
        if (info.type === 'freeze') freezeCount += 1;
        else streakCount += 1;
      }
    });
    return { streakCount, freezeCount };
  }, [markedDaysMap, currentMonth]);

  const calendarTheme = useMemo(
    () => ({
      calendarBackground: COLORS.primaryGreyHex,
      textSectionTitleColor: COLORS.secondaryLightGreyHex,
      selectedDayBackgroundColor: COLORS.primaryOrangeHex,
      selectedDayTextColor: '#FFFFFF',
      todayTextColor: COLORS.primaryOrangeHex,
      dayTextColor: COLORS.primaryWhiteHex,
      monthTextColor: COLORS.primaryWhiteHex,
      arrowColor: COLORS.primaryOrangeHex,
      textDisabledColor: COLORS.primaryLightGreyHex,
      textMonthFontFamily: FONTFAMILY.poppins_semibold,
      textMonthFontSize: FONTSIZE.size_16,
      textDayHeaderFontFamily: FONTFAMILY.poppins_medium,
      textDayHeaderFontSize: FONTSIZE.size_12,
    }),
    [COLORS],
  );

  const renderDay = useCallback(
    ({ date, state }: { date?: DateData; state?: string }) => {
      if (!date) return <View style={styles.dayCellWrapper} />;

      const dateStr = date.dateString;
      const dayInfo = markedDaysMap[dateStr];
      const isDisabled = state === 'disabled';
      const isToday = state === 'today';

      const prevInfo = !isDisabled ? markedDaysMap[shiftDateString(dateStr, -1)] : undefined;
      const nextInfo = !isDisabled ? markedDaysMap[shiftDateString(dateStr, 1)] : undefined;

      const isStreak = !isDisabled && dayInfo?.type === 'streak';
      const isFreeze = !isDisabled && dayInfo?.type === 'freeze';
      const isActive = isStreak || isFreeze;
      const isStreakTip = isStreak && (!nextInfo || nextInfo.type !== 'streak');

      const hasLeftConnector = isActive && Boolean(prevInfo);
      const hasRightConnector = isActive && Boolean(nextInfo);

      const connectorColor = isFreeze
        ? scheme === 'light'
          ? 'rgba(14, 165, 233, 0.16)'
          : 'rgba(56, 189, 248, 0.18)'
        : scheme === 'light'
          ? 'rgba(249, 115, 22, 0.22)'
          : 'rgba(249, 115, 22, 0.28)';

      return (
        <TouchableOpacity
          activeOpacity={0.75}
          disabled={isDisabled}
          style={styles.dayCellWrapper}
        >
          {/* Connected streak/freeze ribbon */}
          {hasLeftConnector && (
            <View
              style={[
                styles.connectorHalf,
                styles.connectorLeft,
                { backgroundColor: connectorColor },
              ]}
            />
          )}
          {hasRightConnector && (
            <View
              style={[
                styles.connectorHalf,
                styles.connectorRight,
                { backgroundColor: connectorColor },
              ]}
            />
          )}

          {/* Day pill */}
          <View
            style={[
              styles.dayCircle,
              isStreak && styles.streakDayCircle,
              isFreeze && styles.freezeDayCircle,
              isToday && !isActive && styles.todayUnloggedCircle,
              isToday && isActive && styles.todayActiveRing,
            ]}
          >
            <Text
              style={[
                styles.dayText,
                isDisabled && styles.disabledDayText,
                isToday && !isActive && styles.todayText,
                isStreak && styles.streakDayText,
                isFreeze && styles.freezeDayText,
              ]}
            >
              {date.day}
            </Text>

            {isStreakTip && (
              <View style={styles.streakBadge}>
                <Ionicons name="flame" size={8} color="#FEF08A" />
              </View>
            )}

            {isFreeze && (
              <View style={styles.freezeBadge}>
                <Ionicons name="snow" size={8} color="#FFFFFF" />
              </View>
            )}
          </View>
        </TouchableOpacity>
      );
    },
    [markedDaysMap, scheme, styles],
  );

  return (
    <View style={styles.calendarContainer}>
      {error && <Text style={styles.errorText}>{error}</Text>}

      <Calendar
        minDate="2025-06-01"
        initialDate={initialDate}
        enableSwipeMonths={true}
        theme={calendarTheme}
        dayComponent={renderDay}
        onMonthChange={handleMonthChange}
      />

      <View style={styles.footerRow}>
        <View style={styles.legendGroup}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, styles.legendStreakSwatch]}>
              <Ionicons name="flame" size={8} color="#FEF08A" />
            </View>
            <Text style={styles.legendText}>
              Streak{monthCounts.streakCount > 0 ? ` (${monthCounts.streakCount})` : ''}
            </Text>
          </View>

          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, styles.legendFreezeSwatch]}>
              <Ionicons
                name="snow"
                size={8}
                color={scheme === 'light' ? '#0284C7' : '#7DD3FC'}
              />
            </View>
            <Text style={styles.legendText}>
              Freeze{monthCounts.freezeCount > 0 ? ` (${monthCounts.freezeCount})` : ''}
            </Text>
          </View>
        </View>

        {isLoading && (
          <ActivityIndicator size="small" color={COLORS.primaryOrangeHex} />
        )}
      </View>
    </View>
  );
};

const createStyles = (COLORS: any, scheme: string) =>
  StyleSheet.create({
    calendarContainer: {
      backgroundColor: COLORS.primaryGreyHex,
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_12,
      marginTop: SPACING.space_10,
      overflow: 'hidden',
    },
    errorText: {
      color: COLORS.primaryRedHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      textAlign: 'center',
      marginBottom: SPACING.space_8,
    },
    dayCellWrapper: {
      width: '100%',
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    connectorHalf: {
      position: 'absolute',
      top: 3,
      bottom: 3,
      width: '52%',
    },
    connectorLeft: {
      left: 0,
    },
    connectorRight: {
      right: 0,
    },
    dayCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    streakDayCircle: {
      backgroundColor: '#EA580C',
      borderWidth: 1.25,
      borderColor: '#FB923C',
      shadowColor: '#F97316',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.45,
      shadowRadius: 4,
      elevation: 3,
    },
    freezeDayCircle: {
      backgroundColor:
        scheme === 'light' ? 'rgba(14, 165, 233, 0.16)' : 'rgba(56, 189, 248, 0.2)',
      borderWidth: 1.5,
      borderColor: '#38BDF8',
    },
    todayUnloggedCircle: {
      borderWidth: 1.5,
      borderColor: COLORS.primaryOrangeHex,
    },
    todayActiveRing: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.25,
      shadowRadius: 3,
      elevation: 3,
    },
    dayText: {
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.primaryWhiteHex,
    },
    disabledDayText: {
      color: COLORS.primaryLightGreyHex,
      opacity: 0.45,
    },
    todayText: {
      color: COLORS.primaryOrangeHex,
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    streakDayText: {
      color: '#FFFFFF',
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    freezeDayText: {
      color: scheme === 'light' ? '#0284C7' : '#BAE6FD',
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    streakBadge: {
      position: 'absolute',
      top: -3,
      right: -3,
      width: 13,
      height: 13,
      borderRadius: 6.5,
      backgroundColor: '#F97316',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
    },
    freezeBadge: {
      position: 'absolute',
      top: -3,
      right: -3,
      width: 13,
      height: 13,
      borderRadius: 6.5,
      backgroundColor: '#0EA5E9',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: SPACING.space_10,
      paddingTop: SPACING.space_10,
      paddingHorizontal: SPACING.space_4,
      borderTopWidth: 1,
      borderTopColor:
        scheme === 'light' ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)',
    },
    legendGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_16,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_8,
    },
    legendSwatch: {
      width: 14,
      height: 14,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    legendStreakSwatch: {
      backgroundColor: '#EA580C',
      borderWidth: 1,
      borderColor: '#FB923C',
    },
    legendFreezeSwatch: {
      backgroundColor:
        scheme === 'light' ? 'rgba(14, 165, 233, 0.16)' : 'rgba(56, 189, 248, 0.2)',
      borderWidth: 1,
      borderColor: '#38BDF8',
    },
    legendText: {
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
    },
  });

export default StreakCalendarView;
