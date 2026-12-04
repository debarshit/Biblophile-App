import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../../../theme/theme';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import { useTheme } from '../../../../contexts/ThemeContext';

interface ReminderSectionProps {
  onReminderPress?: () => void;
}

const ReminderSection: React.FC<ReminderSectionProps> = () => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  const handleTipsPress = async () => {
    try {
      const response = await instance(requests.fetchReadingTips);
      const data = response.data.data;
      Alert.alert('Reading Tips', data.tip);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch reading tips.');
      console.error('Error fetching tips:', error);
    }
  };

  return (
    <TouchableOpacity onPress={handleTipsPress} style={styles.tipCard} activeOpacity={0.8}>
      <View style={styles.tipLeft}>
        <View style={styles.iconCircle}>
          <MaterialIcons name="tips-and-updates" size={18} color={COLORS.primaryOrangeHex} />
        </View>
        <View>
          <Text style={styles.tipTitle}>Reading Tips</Text>
          <Text style={styles.tipSubtitle}>Tap for a quick reading insight</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.secondaryLightGreyHex} />
    </TouchableOpacity>
  );
};

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    tipCard: {
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: COLORS.secondaryDarkGreyHex,
    },
    tipLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_12,
    },
    iconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: COLORS.primaryOrangeHex + '1A',
      alignItems: 'center',
      justifyContent: 'center',
    },
    tipTitle: {
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_14,
      color: COLORS.primaryWhiteHex,
    },
    tipSubtitle: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_10,
      color: COLORS.secondaryLightGreyHex,
    },
  });

export default ReminderSection;
