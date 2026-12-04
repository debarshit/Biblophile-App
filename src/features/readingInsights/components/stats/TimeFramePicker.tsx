import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';

interface TimeFramePickerProps {
  timeFrame: string;
  setTimeFrame: (value: string) => void;
}

const OPTIONS = [
  { label: '7D', value: 'last-week' },
  { label: '30D', value: 'last-month' },
];

const TimeFramePicker: React.FC<TimeFramePickerProps> = ({ timeFrame, setTimeFrame }) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  return (
    <View style={styles.container}>
      {OPTIONS.map((opt) => {
        const isActive = timeFrame === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.pill, isActive && styles.activePill]}
            onPress={() => setTimeFrame(opt.value)}
            activeOpacity={0.8}
          >
            <Text style={[styles.pillText, isActive && styles.activePillText]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export default TimeFramePicker;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_10,
      padding: 3,
      borderWidth: 1,
      borderColor: COLORS.secondaryDarkGreyHex,
    },
    pill: {
      paddingVertical: SPACING.space_4,
      paddingHorizontal: SPACING.space_12,
      borderRadius: BORDERRADIUS.radius_8,
    },
    activePill: {
      backgroundColor: COLORS.primaryOrangeHex,
    },
    pillText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
    },
    activePillText: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_semibold,
    },
  });
