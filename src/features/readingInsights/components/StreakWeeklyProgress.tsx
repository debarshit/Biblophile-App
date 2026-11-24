import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Alert, Platform } from 'react-native';
import { BORDERRADIUS, COLORS, FONTFAMILY, FONTSIZE, SPACING } from '../../../theme/theme';
import { useStreak } from '../../../hooks/useStreak';
import StreakCelebration from '../../../components/StreakCelebration';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../../contexts/ThemeContext';
import GlassEffect from '../../../components/GlassEffect';

const StreakWeeklyProgress = ({ userDetails, onFullWeekComplete }) => {
  const navigation = useNavigation<any>();
  const [showStreakCelebration, setShowStreakCelebration] = useState(false);
  const [celebrationData, setCelebrationData] = useState(null);

  const {
    currentStreak,
    latestUpdateTime,
    streakFreezes,
    weeklyProgress,
    updateStreak,
    loading,
  } = useStreak(userDetails[0]?.accessToken, null, handleCelebration);

  const daysOfWeek = ["S", "M", "T", "W", "T", "F", "S"];

  const { COLORS, scheme } = useTheme();
  const styles = useMemo(() => createStyles(COLORS, scheme), [COLORS, scheme]);

  // ✅ Check if the user has already logged for today
  const hasLoggedToday = useMemo(() => {
    if (!latestUpdateTime) return false;
    const today = new Date();
    const lastUpdate = new Date(latestUpdateTime);
    return (
      today.getFullYear() === lastUpdate.getFullYear() &&
      today.getMonth() === lastUpdate.getMonth() &&
      today.getDate() === lastUpdate.getDate()
    );
  }, [latestUpdateTime]);

  function handleCelebration(streakData) {
    setCelebrationData({
      currentStreak: streakData.currentStreak,
      isNewRecord: streakData.isNewRecord,
      streakFreezes: streakData.streakFreezes ?? streakFreezes,
    });
    setShowStreakCelebration(true);
  }

  function handleCelebrationComplete() {
    setShowStreakCelebration(false);
    setCelebrationData(null);
  }

  function getDayClasses(dayIndex) {
    if (weeklyProgress && weeklyProgress.length === 7) {
      const dayData = weeklyProgress[dayIndex];
      if (dayData && dayData.hasRead) {
        if (dayData.type === 'freeze') {
          return styles.freezeDay;
        }
        return styles.filledDay;
      }
      return styles.day;
    }

    if (!latestUpdateTime) return styles.day;

    const today = new Date();
    const currentDayIndex = today.getDay();
    const lastUpdateDate = new Date(latestUpdateTime);
    const lastUpdateDayIndex = lastUpdateDate.getDay();

    const weekStartIndex = 0;
    const streakEndDayIndex = lastUpdateDayIndex;

    const fillStartDayIndex = Math.max(weekStartIndex, streakEndDayIndex - (currentStreak - 1));
    const fillEndDayIndex = Math.min(currentDayIndex, streakEndDayIndex);

    if (dayIndex >= fillStartDayIndex && dayIndex <= fillEndDayIndex) {
      return styles.filledDay;
    }

    return styles.day;
  }

  function handleBuyNow() {
    Linking.openURL("https://shop.biblophile.com/shop/1/Bookmarks").catch(err =>
      console.error('An error occurred while opening the URL', err)
    );
  }

  async function handleReadTodayPress() {
    if (hasLoggedToday) return;

    try {
      await updateStreak(handleCelebration);
    } catch (err) {
      Alert.alert("Error", "Could not update streak");
    }
  }

  // Confetti logic
  useEffect(() => {
    const checkAllDaysFilled = () => {
      const today = new Date();
      const currentDayIndex = today.getDay();
      const lastUpdateDate = new Date(latestUpdateTime);
      const lastUpdateDayIndex = lastUpdateDate.getDay();

      const weekStartIndex = 0;
      const streakEndDayIndex = lastUpdateDayIndex;
      const fillStartDayIndex = Math.max(weekStartIndex, streakEndDayIndex - (currentStreak - 1));
      const fillEndDayIndex = Math.min(currentDayIndex, streakEndDayIndex);

      if (fillStartDayIndex === 0 && fillEndDayIndex === 6) {
        onFullWeekComplete?.();   // notify parent
      }
    };

    checkAllDaysFilled();
  }, [currentStreak, latestUpdateTime]);

  return (
    <GlassEffect
      glassStyle="regular"
      intensity={25}
      borderRadius={BORDERRADIUS.radius_15}
      style={styles.progressContainer}
    >
      <View style={styles.weekContainer}>
        {daysOfWeek.map((day, index) => (
          <View key={index} style={[styles.dayContainer, getDayClasses(index)]}>
            <Text style={styles.dayText}>{day}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.greeting}>
        Hello, {userDetails[0].userName.split(' ')[0]}! Keep up the good work! 🎉
      </Text>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.readTodayButton, (hasLoggedToday || loading) && styles.readTodayButtonDisabled]}
          onPress={handleReadTodayPress}
          disabled={hasLoggedToday || loading}
        >
          <Text style={styles.readTodayText}>
            {hasLoggedToday ? "Already logged" : loading ? "Updating..." : currentStreak === 0 ? "Start streak" : "I read today"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {navigation.navigate('Stats')}}
        >
          <Text style={styles.streakText}>
            View stats &gt;
          </Text>
        </TouchableOpacity>
      </View>

      <StreakCelebration
        visible={showStreakCelebration}
        streakCount={celebrationData?.currentStreak || 0}
        isNewRecord={celebrationData?.isNewRecord || false}
        onAnimationComplete={handleCelebrationComplete}
      />
    </GlassEffect>
  );
};

export default StreakWeeklyProgress;

const createStyles = (COLORS: any, scheme: string = 'dark') => StyleSheet.create({
  progressContainer: {
    backgroundColor: scheme === 'light'
      ? (Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.65)' : COLORS.primaryDarkGreyHex)
      : (Platform.OS === 'ios' ? 'rgba(30, 33, 40, 0.45)' : COLORS.primaryDarkGreyHex),
    borderRadius: BORDERRADIUS.radius_15,
    padding: SPACING.space_12,
    margin: SPACING.space_10,
    borderWidth: 1,
    borderColor: scheme === 'light' ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.1)',
  },
  streakText: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_14,
    color: COLORS.primaryOrangeHex,
  },
  infoIconContainer: {
    marginLeft: SPACING.space_4,
  },
  infoIcon: {
    fontSize: FONTSIZE.size_14,
    color: COLORS.primaryLightGreyHex,
  },
  tooltip: {
    position: 'absolute',
    right: 0,
    top: 18,
    backgroundColor: COLORS.primaryBlackHex,
    padding: 8,
    borderRadius: 4,
    width: 180,
    zIndex: 5,
  },
  tooltipText: {
    fontFamily: FONTFAMILY.poppins_regular,
    fontSize: FONTSIZE.size_10,
    color: COLORS.primaryWhiteHex,
  },
  buyNowText: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_10,
    color: COLORS.primaryOrangeHex,
    textDecorationLine: 'underline',
  },
  weekContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: SPACING.space_4,
    zIndex: -5,
  },
  dayContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontFamily: FONTFAMILY.poppins_medium,
    fontSize: FONTSIZE.size_10,
    color: COLORS.primaryWhiteHex,
  },
  day: {
    backgroundColor: COLORS.primaryBlackHex,
  },
  filledDay: {
    backgroundColor: COLORS.primaryOrangeHex,
  },
  freezeDay: {
    backgroundColor: '#38BDF8',
  },
  greeting: {
    fontFamily: FONTFAMILY.poppins_medium,
    fontSize: FONTSIZE.size_10,
    color: COLORS.primaryWhiteHex,
    textAlign: 'center',
    marginTop: SPACING.space_4,
    marginBottom: SPACING.space_2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  readTodayButton: {
    backgroundColor: COLORS.primaryOrangeHex,
    borderRadius: BORDERRADIUS.radius_10,
    paddingVertical: SPACING.space_4,
    paddingHorizontal: SPACING.space_12,
    alignSelf: 'center',
    marginTop: SPACING.space_4,
  },
  readTodayButtonDisabled: {
    backgroundColor: COLORS.primaryGreyHex,
  },
  readTodayText: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_12,
    color: COLORS.primaryWhiteHex,
  },
});