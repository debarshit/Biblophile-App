import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../../../theme/theme';
import { useTheme } from '../../../../contexts/ThemeContext';

export type EmptyStatVariant = 'bars-horizontal' | 'bars-vertical' | 'ring' | 'pills';

interface EmptyStatStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  variant?: EmptyStatVariant;
  isError?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

const EmptyStatState: React.FC<EmptyStatStateProps> = ({
  icon,
  title,
  subtitle,
  variant = 'bars-horizontal',
  isError = false,
  actionLabel,
  onAction,
}) => {
  const { COLORS, scheme } = useTheme();
  const styles = useMemo(() => createStyles(COLORS, scheme, isError), [COLORS, scheme, isError]);

  const renderGhostPreview = () => {
    if (isError) return null;

    switch (variant) {
      case 'bars-vertical':
        return (
          <View style={styles.ghostVerticalRow} pointerEvents="none">
            {[28, 46, 36, 58, 42, 30].map((h, i) => (
              <View key={i} style={[styles.ghostVerticalBar, { height: h }]} />
            ))}
          </View>
        );
      case 'ring':
        return (
          <View style={styles.ghostRingWrapper} pointerEvents="none">
            <View style={styles.ghostRingOuter}>
              <View style={styles.ghostRingInner} />
            </View>
          </View>
        );
      case 'pills':
        return (
          <View style={styles.ghostPillsRow} pointerEvents="none">
            {[62, 48, 74, 54, 40].map((w, i) => (
              <View key={i} style={[styles.ghostPill, { width: w }]} />
            ))}
          </View>
        );
      case 'bars-horizontal':
      default:
        return (
          <View style={styles.ghostHorizontalCol} pointerEvents="none">
            {['78%', '56%', '38%'].map((w, i) => (
              <View key={i} style={styles.ghostHorizontalTrack}>
                <View style={[styles.ghostHorizontalFill, { width: w as any }]} />
              </View>
            ))}
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.visualStage}>
        {renderGhostPreview()}
          <Ionicons
            name={isError ? 'alert-circle-outline' : icon}
            size={20}
            color={isError ? COLORS.primaryRedHex : COLORS.primaryOrangeHex}
          />
      </View>

      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      {actionLabel && onAction ? (
        <TouchableOpacity style={styles.actionButton} onPress={onAction} activeOpacity={0.8}>
          <Text style={styles.actionButtonText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export default EmptyStatState;

const createStyles = (COLORS: any, scheme: string, isError: boolean) => {
  const ghostColor =
    scheme === 'light' ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.06)';
  const ghostAccent =
    scheme === 'light' ? 'rgba(209, 120, 66, 0.14)' : 'rgba(209, 120, 66, 0.16)';

  return StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.space_16,
      paddingHorizontal: SPACING.space_12,
      borderRadius: BORDERRADIUS.radius_15,
      backgroundColor:
        scheme === 'light' ? 'rgba(0, 0, 0, 0.025)' : 'rgba(255, 255, 255, 0.025)',
      borderWidth: 1,
      borderColor:
        scheme === 'light' ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)',
    },
    visualStage: {
      width: '100%',
      height: 68,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: SPACING.space_8,
      position: 'relative',
    },
    ghostHorizontalCol: {
      position: 'absolute',
      width: '72%',
      gap: 7,
    },
    ghostHorizontalTrack: {
      height: 7,
      borderRadius: 4,
      backgroundColor: ghostColor,
      overflow: 'hidden',
    },
    ghostHorizontalFill: {
      height: '100%',
      borderRadius: 4,
      backgroundColor: ghostAccent,
    },
    ghostVerticalRow: {
      position: 'absolute',
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      height: 58,
    },
    ghostVerticalBar: {
      width: 12,
      borderRadius: 4,
      backgroundColor: ghostAccent,
    },
    ghostRingWrapper: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    ghostRingOuter: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 7,
      borderColor: ghostAccent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ghostRingInner: {
      width: 46,
      height: 46,
      borderRadius: 23,
    },
    ghostPillsRow: {
      position: 'absolute',
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 6,
      width: '78%',
    },
    ghostPill: {
      height: 18,
      borderRadius: 9,
      backgroundColor: ghostColor,
    },
    title: {
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_14,
      color: COLORS.primaryWhiteHex,
      textAlign: 'center',
      marginBottom: SPACING.space_2,
    },
    subtitle: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
      textAlign: 'center',
      lineHeight: 17,
      maxWidth: 260,
    },
    actionButton: {
      marginTop: SPACING.space_10,
      paddingHorizontal: SPACING.space_15,
      paddingVertical: SPACING.space_4,
      borderRadius: BORDERRADIUS.radius_20,
      backgroundColor: 'rgba(209, 120, 66, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(209, 120, 66, 0.35)',
    },
    actionButtonText: {
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.primaryOrangeHex,
    },
  });
};
