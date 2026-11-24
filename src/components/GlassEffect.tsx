import React, { useContext } from 'react';
import { View, StyleSheet, Platform, ViewProps, ViewStyle, StyleProp } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, GlassStyle } from 'expo-glass-effect';
import { BlurView, BlurTint } from 'expo-blur';
import { ThemeContext } from '../contexts/ThemeContext';

export interface GlassEffectProps extends ViewProps {
  glassStyle?: GlassStyle;
  isInteractive?: boolean;
  intensity?: number;
  tint?: BlurTint;
  borderRadius?: number;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  colorScheme?: 'auto' | 'light' | 'dark';
}

export const isLiquidGlassSupported = () => {
  return Platform.OS === 'ios' && typeof isGlassEffectAPIAvailable === 'function' && isGlassEffectAPIAvailable();
};

export const GlassEffect: React.FC<GlassEffectProps> = ({
  glassStyle = 'clear',
  isInteractive = true,
  intensity = 35,
  tint,
  borderRadius = 0,
  children,
  style,
  colorScheme,
  ...rest
}) => {
  const theme = useContext(ThemeContext);
  const activeScheme = colorScheme ?? theme?.scheme ?? 'dark';
  const activeTint: BlurTint = tint ?? (activeScheme === 'dark' ? 'dark' : 'light');
  const supportsGlass = isLiquidGlassSupported();

  if (supportsGlass) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        isInteractive={isInteractive}
        colorScheme={activeScheme}
        style={[{ borderRadius, overflow: 'hidden' }, style]}
        {...rest}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <BlurView
      intensity={intensity}
      tint={activeTint}
      style={[{ borderRadius, overflow: 'hidden' }, style]}
      {...rest}
    >
      {children}
    </BlurView>
  );
};

export const GlassBackground: React.FC<GlassEffectProps> = ({
  glassStyle = 'clear',
  isInteractive = true,
  intensity = 25,
  tint,
  colorScheme,
  style,
}) => {
  const theme = useContext(ThemeContext);
  const activeScheme = colorScheme ?? theme?.scheme ?? 'dark';
  const activeTint: BlurTint = tint ?? (activeScheme === 'dark' ? 'dark' : 'light');
  const supportsGlass = isLiquidGlassSupported();

  if (supportsGlass) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        isInteractive={isInteractive}
        colorScheme={activeScheme}
        style={[StyleSheet.absoluteFillObject, style]}
      />
    );
  }

  return (
    <BlurView
      intensity={intensity}
      tint={activeTint}
      style={[
        StyleSheet.absoluteFillObject,
        { backgroundColor: activeScheme === 'dark' ? 'rgba(12, 15, 20, 0.45)' : 'rgba(255, 255, 255, 0.55)' },
        style,
      ]}
    />
  );
};

export default GlassEffect;