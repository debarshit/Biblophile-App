/**
 * TEMPORARY SEASONAL UI CONFIG (Christmas / Holiday 2026)
 *
 * Easy removal:
 * 1. Quick disable: set `CHRISTMAS_UI_ENABLED = false` below (or set PostHog flag
 *    `christmas_ui_enabled` to `false` remotely).
 * 2. Full removal: delete `src/seasonal/christmas/` and remove the two imports in
 *    `src/components/HeaderBar.tsx` and `src/features/discover/screens/HomeScreen.tsx`.
 */

export const CHRISTMAS_UI_ENABLED = true;

export const CHRISTMAS_FEATURE_FLAG = 'christmas_ui_enabled';

export const CHRISTMAS_DISMISS_STORAGE_KEY = 'biblophile_christmas_banner_dismissed_at_2026';

/** Re-show the holiday greeting card 3 days after dismissal. */
export const CHRISTMAS_BANNER_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Auto-expires after Jan 2 so the UI doesn't linger past the holiday season
 * even if a user hasn't updated or the flag hasn't been flipped yet.
 */
export function isWithinChristmasWindow(now: Date = new Date()): boolean {
  const month = now.getMonth(); // 0-indexed: 11 = Dec, 0 = Jan
  const day = now.getDate();

  if (month === 11 && day >= 12) return true; // Dec 12 - Dec 31
  if (month === 0 && day <= 2) return true;   // Jan 1 - Jan 2
  return false;
}

export const CHRISTMAS_PALETTE = {
  dark: {
    gradientStart: '#143125', // Deep cozy pine
    gradientMid: '#1B3E2E',
    gradientEnd: '#2A181B',   // Subtle mulled wine / berry warmth
    border: 'rgba(212, 175, 55, 0.35)', // Warm gold border
    accentGold: '#E8C468',
    accentRed: '#D94A4A',
    textPrimary: '#F8F5EE',
    textSecondary: '#D4CFC3',
    snowColor: 'rgba(255, 255, 255, 0.72)',
  },
  light: {
    gradientStart: '#1E4635', // Rich evergreen card stands out cleanly on warm cream
    gradientMid: '#26533F',
    gradientEnd: '#4A2026',
    border: 'rgba(212, 175, 55, 0.5)',
    accentGold: '#F2D074',
    accentRed: '#D94A4A',
    textPrimary: '#FFFFFF',
    textSecondary: '#EFE9DC',
    snowColor: 'rgba(209, 120, 66, 0.25)', // Subtle warm frost tint on light background
  },
} as const;