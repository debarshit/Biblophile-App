import React, { createContext, useContext, useMemo, useRef, useState, useEffect } from 'react';
import { View, StyleSheet, Dimensions, useColorScheme } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import Svg, { Defs, Mask, Rect, Circle, Image as SvgImage } from 'react-native-svg';
import { BORDERRADIUS, DARK_COLORS, FONTFAMILY, FONTSIZE, LIGHT_COLORS, SPACING } from '../theme/theme';
import { useStore } from '../store/store';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextType {
  COLORS: typeof DARK_COLORS;
  SPACING: typeof SPACING;
  FONTSIZE: typeof FONTSIZE;
  FONTFAMILY: typeof FONTFAMILY;
  BORDERRADIUS: typeof BORDERRADIUS;
  scheme: 'light' | 'dark';
  themePreference: ThemePreference;
  switchThemeWithTransition: (
    nextTheme: ThemePreference,
    coords?: { x: number; y: number }
  ) => Promise<void>;
}

export const ThemeContext = createContext<ThemeContextType | null>(null);

/**
 * Animated SVG Cutout Overlay:
 * Renders the snapshot of the old theme.
 * As radius expands from 0 to maxRadius, the black circle inside the mask punches a hole
 * directly through the old snapshot, revealing the live new theme cards and elements underneath!
 */
const CircularTransitionOverlay = ({
  snapshotUri,
  originX,
  originY,
  maxRadius,
  onComplete,
}: {
  snapshotUri: string;
  originX: number;
  originY: number;
  maxRadius: number;
  onComplete: () => void;
}) => {
  const [radius, setRadius] = useState(0);

  useEffect(() => {
    const duration = 400; // ms
    const startTime = Date.now();
    let animId: number;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease-out cubic: 1 - pow(1 - progress, 3)
      const eased = 1 - Math.pow(1 - progress, 3);
      setRadius(eased * maxRadius);

      if (progress < 1) {
        animId = requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [maxRadius, onComplete]);

  const { width, height } = Dimensions.get('window');

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <Mask id="circularCutoutMask">
            {/* White keeps the old theme snapshot visible */}
            <Rect x="0" y="0" width={width} height={height} fill="#FFFFFF" />
            {/* Black punches a transparent hole revealing the new theme underneath */}
            <Circle cx={originX} cy={originY} r={radius} fill="#000000" />
          </Mask>
        </Defs>

        <SvgImage
          href={{ uri: snapshotUri }}
          width={width}
          height={height}
          preserveAspectRatio="xMidYMid slice"
          mask="url(#circularCutoutMask)"
        />
      </Svg>
    </View>
  );
};

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemScheme = useColorScheme();
  const themePreference = useStore((state) => state.themePreference);
  const setThemePreference = useStore((state) => state.setThemePreference);

  const scheme = useMemo<'light' | 'dark'>(() => {
    if (themePreference === 'system') return systemScheme === 'dark' ? 'dark' : 'light';
    return themePreference === 'dark' ? 'dark' : 'light';
  }, [themePreference, systemScheme]);

  const theme = useMemo(() => {
    const COLORS = scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;

    return {
      COLORS,
      SPACING,
      FONTSIZE,
      FONTFAMILY,
      BORDERRADIUS,
      scheme,
      themePreference,
    };
  }, [scheme, themePreference]);

  const [transitionState, setTransitionState] = useState<{
    active: boolean;
    snapshotUri: string | null;
    x: number;
    y: number;
    radius: number;
  }>({
    active: false,
    snapshotUri: null,
    x: 0,
    y: 0,
    radius: 0,
  });

  const isTransitioningRef = useRef(false);
  const containerRef = useRef<View>(null);

  /**
   * True Circular Reveal Theme Transition (Pure JS / SVG - Zero Native Changes)
   * Captures the old theme snapshot, updates the live app underneath to the new theme,
   * and expands a circular mask revealing the new elements as the wave passes through.
   */
  const switchThemeWithTransition = async (
    nextPreference: ThemePreference,
    coords?: { x: number; y: number }
  ) => {
    if (isTransitioningRef.current) return;

    // Check if the visual scheme actually changes
    const currentResolvedScheme = scheme;
    const nextResolvedScheme =
      nextPreference === 'system'
        ? (systemScheme === 'dark' ? 'dark' : 'light')
        : nextPreference;

    if (currentResolvedScheme === nextResolvedScheme) {
      setThemePreference(nextPreference);
      return;
    }

    const { width, height } = Dimensions.get('window');
    const x = coords?.x ?? width / 2;
    const y = coords?.y ?? height / 2;

    const maxRadius = Math.hypot(
      Math.max(x, width - x),
      Math.max(y, height - y)
    );

    isTransitioningRef.current = true;

    let snapshotUri: string | null = null;
    try {
      if (containerRef.current) {
        snapshotUri = await captureRef(containerRef, {
          format: 'png',
          quality: 0.9,
          result: 'tmpfile',
        });
      }
    } catch (err) {
      console.warn('Theme snapshot capture failed, falling back to instant switch:', err);
    }

    if (!snapshotUri) {
      setThemePreference(nextPreference);
      isTransitioningRef.current = false;
      return;
    }

    setTransitionState({
      active: true,
      snapshotUri,
      x,
      y,
      radius: maxRadius,
    });

    // Flip the live app underneath to the new theme immediately
    setThemePreference(nextPreference);
  };

  const handleTransitionComplete = () => {
    setTransitionState({
      active: false,
      snapshotUri: null,
      x: 0,
      y: 0,
      radius: 0,
    });
    isTransitioningRef.current = false;
  };

  return (
    <ThemeContext.Provider value={{ ...theme, switchThemeWithTransition }}>
      <View ref={containerRef} collapsable={false} style={styles.container}>
        {/* Layer 1: Live app is rendered directly at all times (no unmounting, zero state loss) */}
        {children}

        {/* Layer 2: Circular Cutout Overlay (reveals live new theme as the wave expands) */}
        {transitionState.active && transitionState.snapshotUri && (
          <CircularTransitionOverlay
            snapshotUri={transitionState.snapshotUri}
            originX={transitionState.x}
            originY={transitionState.y}
            maxRadius={transitionState.radius}
            onComplete={handleTransitionComplete}
          />
        )}
      </View>
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }

  return context;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});