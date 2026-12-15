import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle, Path } from 'react-native-svg';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../theme/theme';
import { useTheme } from '../../contexts/ThemeContext';
import {
  CHRISTMAS_BANNER_COOLDOWN_MS,
  CHRISTMAS_DISMISS_STORAGE_KEY,
  CHRISTMAS_PALETTE,
} from './config';
import { useChristmasUI } from './useChristmasUI';

/**
 * Dismissible, cozy holiday greeting card shown near the top of HomeScreen.
 */
export const HolidayGreetingBanner: React.FC = () => {
  const { isActive } = useChristmasUI();
  const { scheme } = useTheme();
  const [dismissed, setDismissed] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(CHRISTMAS_DISMISS_STORAGE_KEY)
      .then((val) => {
        if (!mounted) return;
        if (!val) {
          setDismissed(false);
          return;
        }
        const dismissedAt = Number(val);
        const isWithinCooldown =
          Number.isFinite(dismissedAt) &&
          Date.now() - dismissedAt < CHRISTMAS_BANNER_COOLDOWN_MS;
        setDismissed(isWithinCooldown);
      })
      .catch(() => {
        if (mounted) setDismissed(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleDismiss = async () => {
    setDismissed(true);
    try {
      await AsyncStorage.setItem(CHRISTMAS_DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Non-critical if storage write fails
    }
  };

  if (!isActive || dismissed) {
    return null;
  }

  const palette = CHRISTMAS_PALETTE[scheme];

  return (
    <View style={styles.wrapper}>
      <LinearGradient
        colors={[palette.gradientStart, palette.gradientMid, palette.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.card, { borderColor: palette.border }]}
      >
        <View style={styles.iconBox}>
          <Svg width={30} height={32} viewBox="0 0 32 34">
            {/* Simple cozy pine tree */}
            <Path d="M16 3 L24 13 H8 Z" fill="#3B875B" />
            <Path d="M16 9 L26 21 H6 Z" fill="#2E6F49" />
            <Path d="M16 16 L28 28 H4 Z" fill="#235A3A" />
            <Path d="M14 28 H18 V32 H14 Z" fill="#8C583A" />
            {/* Gold star & ornaments */}
            <Circle cx={16} cy={3} r={2} fill={palette.accentGold} />
            <Circle cx={13} cy={17} r={1.6} fill={palette.accentRed} />
            <Circle cx={20} cy={22} r={1.6} fill={palette.accentGold} />
            <Circle cx={11} cy={24} r={1.5} fill="#FFFFFF" />
          </Svg>
        </View>

        <View style={styles.textColumn}>
          <Text style={[styles.title, { color: palette.accentGold }]}>
            Cozy Holiday Reads
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Happy Holidays! Curl up with a winter book and keep your reading streak glowing.
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleDismiss}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Dismiss holiday greeting"
          style={styles.closeButton}
        >
          <Ionicons name="close" size={16} color={palette.textSecondary} />
        </TouchableOpacity>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: SPACING.space_20,
    marginTop: SPACING.space_8,
    marginBottom: SPACING.space_4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDERRADIUS.radius_15,
    borderWidth: 1,
    paddingVertical: SPACING.space_12,
    paddingHorizontal: SPACING.space_15,
    gap: SPACING.space_12,
  },
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textColumn: {
    flex: 1,
  },
  title: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_14,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: FONTFAMILY.poppins_regular,
    fontSize: FONTSIZE.size_12,
    lineHeight: 17,
  },
  closeButton: {
    alignSelf: 'flex-start',
    padding: 2,
  },
});