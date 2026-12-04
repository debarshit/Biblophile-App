import React, { useMemo } from 'react';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';

interface StatsOverviewBentoProps {
  year: number;
  totalBooks: number;
  totalPages: number;
  loading?: boolean;
}

const StatsOverviewBento: React.FC<StatsOverviewBentoProps> = ({
  year,
  totalBooks,
  totalPages,
  loading = false,
}) => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  return (
    <View style={styles.row}>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBadge}>
            <Ionicons name="book-outline" size={16} color={COLORS.primaryOrangeHex} />
          </View>
          <Text style={styles.label}>Books ({year})</Text>
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.primaryOrangeHex} style={styles.loader} />
        ) : (
          <Text style={styles.value}>{totalBooks.toLocaleString()}</Text>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBadge}>
            <Ionicons name="document-text-outline" size={16} color={COLORS.primaryOrangeHex} />
          </View>
          <Text style={styles.label}>Pages ({year})</Text>
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.primaryOrangeHex} style={styles.loader} />
        ) : (
          <Text style={styles.value}>{totalPages.toLocaleString()}</Text>
        )}
      </View>
    </View>
  );
};

export default StatsOverviewBento;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: SPACING.space_12,
      marginTop: SPACING.space_8,
    },
    card: {
      flex: 1,
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_15,
      borderWidth: 1,
      borderColor: COLORS.secondaryDarkGreyHex,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_8,
      marginBottom: SPACING.space_8,
    },
    iconBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: COLORS.primaryOrangeHex + '1A',
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
    },
    value: {
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_24,
      color: COLORS.primaryWhiteHex,
    },
    loader: {
      alignSelf: 'flex-start',
      marginVertical: SPACING.space_4,
    },
  });
