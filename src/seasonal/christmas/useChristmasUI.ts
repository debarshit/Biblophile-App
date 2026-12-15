import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useFeatureFlags } from 'posthog-react-native';
import {
  CHRISTMAS_FEATURE_FLAG,
  CHRISTMAS_UI_ENABLED,
  isWithinChristmasWindow,
} from './config';

interface ChristmasUIState {
  isActive: boolean;
  reduceMotion: boolean;
}

/**
 * Determines whether the temporary Christmas UI should render.
 * Respects:
 * 1. Master kill-switch (`CHRISTMAS_UI_ENABLED`)
 * 2. Seasonal date window (Dec 12 - Jan 2)
 * 3. Optional PostHog remote kill-switch (`christmas_ui_enabled === false` when the flag exists)
 * 4. OS Reduce Motion preference
 */
export function useChristmasUI(): ChristmasUIState {
  const featureFlags = useFeatureFlags();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(Boolean(enabled))
    );

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  if (!CHRISTMAS_UI_ENABLED || !isWithinChristmasWindow()) {
    return { isActive: false, reduceMotion };
  }

  // Allow PostHog to remotely disable the seasonal UI without an OTA update.
  // If the flag hasn't loaded yet or doesn't exist in PostHog, default to active.
  if (
    featureFlags &&
    Object.prototype.hasOwnProperty.call(featureFlags, CHRISTMAS_FEATURE_FLAG) &&
    featureFlags[CHRISTMAS_FEATURE_FLAG] === false
  ) {
    return { isActive: false, reduceMotion };
  }

  return { isActive: true, reduceMotion };
}