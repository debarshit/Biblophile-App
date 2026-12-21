import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAnalytics } from '../../../utils/analytics';
import { useStore } from '../../../store/store';
import { FONTFAMILY, FONTSIZE, SPACING } from '../../../theme/theme';
import instance from '../../../services/axios';
import requests from '../../../services/requests';
import { convertHttpToHttps } from '../../../utils/convertHttpToHttps';
import Mascot from '../../../components/Mascot';

const VIBES = [
  { id: 'atmospheric', label: 'Atmospheric', sub: 'Moody & immersive', emotionId: 7, cardBg: '#3D4C8A', cover: require('../../../assets/onboarding/atmospheric.jpg') },
  { id: 'fast-paced', label: 'Fast-paced', sub: 'Page-turners', emotionId: 6, cardBg: '#B86B23', cover: require('../../../assets/onboarding/fast-paced.jpg') },
  { id: 'cozy', label: 'Cozy', sub: 'Warm & comforting', emotionId: 1, cardBg: '#3C7A57', cover: require('../../../assets/onboarding/cozy.jpg') },
  { id: 'complex', label: 'Complex', sub: 'Layered & cerebral', emotionId: 5, cardBg: '#6C468E', cover: require('../../../assets/onboarding/complex.jpg') },
  { id: 'bittersweet', label: 'Bittersweet', sub: 'Emotional depth', emotionId: 2, cardBg: '#A63A4B', cover: require('../../../assets/onboarding/bittersweet.jpg') },
  { id: 'worldbuilding', label: 'Worldbuilding', sub: 'Rich universes', emotionId: 6, cardBg: '#2A7280', cover: require('../../../assets/onboarding/worldbuilding.jpg') },
];

const GOAL_PRESETS: Array<{
  id: string;
  label: string;
  sublabel: string;
  goal: number;
  goalType: 'books' | 'pages';
}> = [
  { id: '12_books', label: '12 books / year', sublabel: '1 book a month · steady & relaxed', goal: 12, goalType: 'books' },
  { id: '24_books', label: '24 books / year', sublabel: '2 books a month · regular habit', goal: 24, goalType: 'books' },
  { id: '15_pages', label: '15 pages / day', sublabel: 'Daily page streak target', goal: 15, goalType: 'pages' },
];

const REMINDER_PRESETS = [
  { id: 'morning', label: 'Morning', time: '8:30 AM', hour: 8, minute: 30, emoji: '☀️' },
  { id: 'evening', label: 'Evening', time: '6:00 PM', hour: 18, minute: 0, emoji: '🌆' },
  { id: 'bedtime', label: 'Bedtime', time: '9:30 PM', hour: 21, minute: 30, emoji: '🌙' },
];

interface SeedBook {
  bookId: string;
  title: string;
  author?: string;
  photo?: string;
}

const TOTAL_STEPS = 4;

const normalizeBookItem = (b: any): SeedBook | null => {
  const bookId = String(b?.BookId || b?.GoogleBookId || b?.bookId || b?.id || '');
  if (!bookId || bookId === 'undefined' || bookId === 'null') return null;
  return {
    bookId,
    title: b?.BookName || b?.title || b?.ProductName || b?.name || 'Untitled',
    author: b?.AuthorName || b?.author || '',
    photo: b?.BookPhoto || b?.photo || b?.ProductPhoto || b?.imagelink_square || '',
  };
};

const OnboardingScreen = ({ navigation }: any) => {
  const { COLORS } = useTheme();
  const analytics = useAnalytics();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  const setOnboardingVibes = useStore((s: any) => s.setOnboardingVibes);
  const setOnboardingSeededBooks = useStore((s: any) => s.setOnboardingSeededBooks);
  const setOnboardingGoal = useStore((s: any) => s.setOnboardingGoal);
  const setOnboardingReminderPreset = useStore((s: any) => s.setOnboardingReminderPreset);
  const setHasCompletedInteractiveOnboarding = useStore(
    (s: any) => s.setHasCompletedInteractiveOnboarding,
  );

  const [step, setStep] = useState(0);
  const [selectedVibes, setSelectedVibes] = useState<string[]>([]);
  const [selectedBooks, setSelectedBooks] = useState<SeedBook[]>([]);

  // Goal state (presets + custom)
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>('12_books');
  const [customGoalValue, setCustomGoalValue] = useState('10');
  const [customGoalType, setCustomGoalType] = useState<'books' | 'pages'>('books');

  const [selectedReminder, setSelectedReminder] = useState<typeof REMINDER_PRESETS[0] | null>(
    REMINDER_PRESETS[2],
  );

  const [candidateBooks, setCandidateBooks] = useState<SeedBook[]>([]);
  const [booksLoading, setBooksLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilterChip, setActiveFilterChip] = useState<string>('for_you');
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    analytics.track('onboarding_viewed');
  }, []);

  useEffect(() => {
    analytics.track('onboarding_page_viewed', { pageIndex: step });
    fadeAnim.setValue(0.85);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();

    if (step === 1) {
      loadCandidateBooks(searchQuery, activeFilterChip);
    }
  }, [step]);

  const loadCandidateBooks = async (query?: string, filterChip = activeFilterChip) => {
    setBooksLoading(true);
    try {
      let rawItems: any[] = [];
      const trimmed = query?.trim() || '';

      if (trimmed.length >= 2) {
        // Use searchExternalBooks which returns [{ BookId, GoogleBookId, BookName, BookPhoto }]
        const res = await instance.get(
          `${requests.searchExternalBooks}${encodeURIComponent(trimmed)}`,
        );
        rawItems = Array.isArray(res.data?.data) ? res.data.data : [];
      } else {
        const pickedVibes =
          filterChip !== 'for_you'
            ? VIBES.filter((v) => v.id === filterChip)
            : VIBES.filter((v) => selectedVibes.includes(v.id)).slice(0, 2);

        if (pickedVibes.length > 0) {
          const responses = await Promise.allSettled(
            pickedVibes.map((v) =>
              instance.get(requests.getFilteredRecommendations, {
                params: { moods: String(v.emotionId), match: 'any' },
              }),
            ),
          );
          for (const r of responses) {
            if (r.status === 'fulfilled') {
              const items = r.value.data?.data?.items || [];
              rawItems.push(...items);
            }
          }
        }
        if (rawItems.length === 0) {
          const hotRes = await instance.get(requests.fetchHotRecommendations);
          rawItems = hotRes.data?.data?.items || [];
        }
      }

      const seen = new Set<string>();
      const mapped: SeedBook[] = [];
      for (const raw of rawItems) {
        const normalized = normalizeBookItem(raw);
        if (normalized && !seen.has(normalized.bookId)) {
          seen.add(normalized.bookId);
          mapped.push(normalized);
        }
        if (mapped.length >= 24) break;
      }

      setCandidateBooks(mapped);
    } catch (err) {
      console.warn('[Onboarding] Failed to load books:', err);
    } finally {
      setBooksLoading(false);
    }
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      loadCandidateBooks(text);
    }, 350);
  };

  const toggleVibe = (id: string) => {
    setSelectedVibes((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id],
    );
  };

  const toggleBook = (book: SeedBook) => {
    setSelectedBooks((prev) => {
      const exists = prev.some((b) => b.bookId === book.bookId);
      if (exists) return prev.filter((b) => b.bookId !== book.bookId);
      return [...prev, book];
    });
  };

  const resolveGoal = (): { goal: number; goalType: 'books' | 'pages' } | null => {
    if (!selectedGoalId) return null;
    if (selectedGoalId === 'custom') {
      const parsed = parseInt(customGoalValue, 10);
      if (!parsed || parsed <= 0) return null;
      return { goal: parsed, goalType: customGoalType };
    }
    const preset = GOAL_PRESETS.find((g) => g.id === selectedGoalId);
    return preset ? { goal: preset.goal, goalType: preset.goalType } : null;
  };

  const finishOnboarding = (skipped = false) => {
    const resolvedGoal = resolveGoal();
    setOnboardingVibes(selectedVibes);
    setOnboardingSeededBooks(selectedBooks);
    setOnboardingGoal(resolvedGoal);
    setOnboardingReminderPreset(
      selectedReminder
        ? { hour: selectedReminder.hour, minute: selectedReminder.minute, label: selectedReminder.time }
        : null,
    );
    setHasCompletedInteractiveOnboarding(true);

    if (skipped) {
      analytics.track('onboarding_skipped', { step });
    } else {
      analytics.track('onboarding_completed', {
        vibes_count: selectedVibes.length,
        seeded_books_count: selectedBooks.length,
        has_goal: !!resolvedGoal,
        has_reminder: !!selectedReminder,
      });
    }
    navigation.navigate('SignupLogin', { fromOnboarding: true });
  };

  const handleNext = () => {
    if (step === 0) {
      if (selectedVibes.length > 0) {
        analytics.track('onboarding_vibes_selected', { vibes: selectedVibes });
      }
      setStep(1);
    } else if (step === 1) {
      if (selectedBooks.length > 0) {
        analytics.track('onboarding_books_seeded', { count: selectedBooks.length });
      }
      setStep(2);
    } else if (step === 2) {
      const resolvedGoal = resolveGoal();
      if (resolvedGoal) {
        analytics.track('onboarding_goal_selected', resolvedGoal);
      }
      setStep(3);
    } else {
      if (selectedReminder) {
        analytics.track('onboarding_reminder_preset_selected', {
          preset: selectedReminder.id,
          time: selectedReminder.time,
        });
      }
      finishOnboarding(false);
    }
  };

  const handleSkipStep = () => {
    if (step < TOTAL_STEPS - 1) {
      setStep((s) => s + 1);
    } else {
      setSelectedReminder(null);
      finishOnboarding(false);
    }
  };

  const resolvedGoalPreview = resolveGoal();

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Minimalist Top Bar (Spotify / BeReal style) */}
      <View style={styles.topBar}>
        {step > 0 ? (
          <TouchableOpacity
            onPress={() => setStep((s) => s - 1)}
            style={styles.circleNavBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="chevron-left" size={20} color={COLORS.primaryWhiteHex} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 34 }} />
        )}

        <View style={styles.dotRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
            <View
              key={idx}
              style={[styles.dot, idx === step ? styles.dotActive : styles.dotInactive]}
            />
          ))}
        </View>

        <TouchableOpacity
          onPress={() => finishOnboarding(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <Animated.View style={[styles.body, { opacity: fadeAnim }]}>
        {step === 0 && (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.kicker}>STEP 1 · YOUR TASTE</Text>
            <Text style={styles.heading}>What books do you like?</Text>
            <Text style={styles.subheading}>
              Pick a few vibes — we'll tune your recommendations without touching your shelves.
            </Text>

            <View style={styles.vibeGrid}>
              {VIBES.map((vibe) => {
                const active = selectedVibes.includes(vibe.id);
                return (
                  <TouchableOpacity
                    key={vibe.id}
                    onPress={() => toggleVibe(vibe.id)}
                    style={[
                      styles.vibeCard,
                      { backgroundColor: vibe.cardBg },
                      active && styles.vibeCardActive,
                    ]}
                    activeOpacity={0.85}
                  >
                    <View style={styles.vibeTopRow}>
                      <Text style={styles.vibeLabel}>{vibe.label}</Text>
                    </View>
                    <Text style={styles.vibeSub} numberOfLines={2}>{vibe.sub}</Text>
                    <Image source={vibe.cover} style={styles.vibeCoverImage} resizeMode="cover" />
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        )}

        {step === 1 && (
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>STEP 2 · RECOMMENDATIONS</Text>
            <Text style={styles.heading}>Choose 3 or more books you like.</Text>
            <Text style={styles.subheading}>
              Used only to tune your recommendations — won't clutter your shelves or Goodreads import.
            </Text>

            {/* Search Bar */}
            <View style={styles.spotifySearchBar}>
              <Feather name="search" size={16} color={COLORS.secondaryLightGreyHex} />
              <TextInput
                style={styles.spotifySearchInput}
                placeholder="Search"
                placeholderTextColor={COLORS.secondaryLightGreyHex}
                value={searchQuery}
                onChangeText={handleSearchChange}
                onSubmitEditing={() => loadCandidateBooks(searchQuery, activeFilterChip)}
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSearchQuery('');
                    loadCandidateBooks('', activeFilterChip);
                  }}
                >
                  <Feather name="x" size={16} color={COLORS.secondaryLightGreyHex} />
                </TouchableOpacity>
              )}
            </View>

            {/* Spotify-style Horizontal Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroll}
              contentContainerStyle={styles.chipRow}
            >
              {[
                { id: 'for_you', label: 'For You' },
                ...VIBES.filter((v) => selectedVibes.includes(v.id)).map((v) => ({
                  id: v.id,
                  label: v.label,
                })),
              ].map((chip) => {
                const isChipActive = activeFilterChip === chip.id;
                return (
                  <TouchableOpacity
                    key={chip.id}
                    onPress={() => {
                      setActiveFilterChip(chip.id);
                      loadCandidateBooks(searchQuery, chip.id);
                    }}
                    style={[styles.filterChip, isChipActive && styles.filterChipActive]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isChipActive && styles.filterChipTextActive,
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {booksLoading ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" color={COLORS.primaryOrangeHex} />
              </View>
            ) : candidateBooks.length === 0 ? (
              <View style={styles.centered}>
                <Text style={styles.emptySearchText}>
                  No books found. Try another title or skip for now.
                </Text>
              </View>
            ) : (
              <FlatList
                data={candidateBooks}
                numColumns={3}
                keyExtractor={(item) => item.bookId}
                columnWrapperStyle={styles.bookRow}
                contentContainerStyle={{ paddingBottom: 24 }}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => {
                  const isSelected = selectedBooks.some((b) => b.bookId === item.bookId);
                  return (
                    <TouchableOpacity
                      onPress={() => toggleBook(item)}
                      style={styles.bookTile}
                      activeOpacity={0.85}
                    >
                      <View style={styles.bookCoverWrap}>
                        {item.photo ? (
                          <Image
                            source={{ uri: convertHttpToHttps(item.photo) }}
                            style={[styles.bookCover, isSelected && styles.bookCoverSelected]}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={[styles.bookCover, styles.bookPlaceholder]}>
                            <Feather name="book" size={22} color={COLORS.secondaryLightGreyHex} />
                          </View>
                        )}
                        {isSelected && (
                          <View style={styles.bookCheckBadge}>
                            <Feather name="check" size={12} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={2} style={styles.bookTitle}>
                        {item.title}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        )}

        {step === 2 && (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.kicker}>STEP 3 · YOUR RHYTHM</Text>
            <Text style={styles.heading}>Set a gentle reading goal.</Text>
            <Text style={styles.subheading}>
              Small, realistic targets build streaks without the pressure.
            </Text>

            <View style={styles.optionList}>
              {GOAL_PRESETS.map((opt) => {
                const active = selectedGoalId === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => setSelectedGoalId(active ? null : opt.id)}
                    style={[styles.optionCard, active && styles.optionCardActive]}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionTitle}>{opt.label}</Text>
                      <Text style={styles.optionSub}>{opt.sublabel}</Text>
                    </View>
                    {active && (
                      <View style={styles.vibeCheckBadge}>
                        <Feather name="check" size={12} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}

              {/* Custom Goal Option */}
              <TouchableOpacity
                onPress={() => setSelectedGoalId('custom')}
                style={[styles.optionCard, selectedGoalId === 'custom' && styles.optionCardActive]}
                activeOpacity={0.85}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>Custom goal</Text>
                  <Text style={styles.optionSub}>Pick your own number of books or pages</Text>

                  {selectedGoalId === 'custom' && (
                    <View style={styles.customGoalRow}>
                      <TextInput
                        style={styles.customGoalInput}
                        keyboardType="number-pad"
                        value={customGoalValue}
                        onChangeText={setCustomGoalValue}
                        placeholder="15"
                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                        maxLength={5}
                      />
                      <TouchableOpacity
                        onPress={() => setCustomGoalType('books')}
                        style={[
                          styles.unitPill,
                          customGoalType === 'books' && styles.unitPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.unitPillText,
                            customGoalType === 'books' && styles.unitPillTextActive,
                          ]}
                        >
                          books / yr
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setCustomGoalType('pages')}
                        style={[
                          styles.unitPill,
                          customGoalType === 'pages' && styles.unitPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.unitPillText,
                            customGoalType === 'pages' && styles.unitPillTextActive,
                          ]}
                        >
                          pages / day
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                {selectedGoalId === 'custom' && (
                  <View style={styles.vibeCheckBadge}>
                    <Feather name="check" size={12} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {step === 3 && (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.kicker}>STEP 4 · DAILY NUDGE</Text>
            <Text style={styles.heading}>Turn on reading nudges?</Text>
            <Text style={styles.subheading}>
              {resolvedGoalPreview
                ? `A quiet daily reminder helps you hit your ${resolvedGoalPreview.goal} ${resolvedGoalPreview.goalType === 'books' ? 'books/year' : 'pages/day'} goal.`
                : 'Pick a time for a gentle daily nudge. You can change or mute it anytime in Settings.'}
            </Text>

            {/* Chic Notification Preview Card */}
            <View style={styles.notifPreviewCard}>
              <View style={styles.notifIcon}>
                <Mascot emotion="reading" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.notifAppName}>BIBLOPHILE · {selectedReminder?.time || '9:30 PM'}</Text>
                <Text style={styles.notifBody}>
                  10 minutes tonight keeps your streak alive. Ready to read?
                </Text>
              </View>
            </View>

            <View style={styles.optionList}>
              {REMINDER_PRESETS.map((preset) => {
                const active = selectedReminder?.id === preset.id;
                return (
                  <TouchableOpacity
                    key={preset.id}
                    onPress={() => setSelectedReminder(active ? null : preset)}
                    style={[styles.optionCard, active && styles.optionCardActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.presetEmoji}>{preset.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionTitle}>
                        {preset.label} · {preset.time}
                      </Text>
                    </View>
                    {active && (
                      <View style={styles.vibeCheckBadge}>
                        <Feather name="check" size={12} color="#121212" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        )}
      </Animated.View>

      {/* Spotify-style Full-Pill Docked Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.primaryPillBtn,
            step === 0 && selectedVibes.length === 0 && styles.primaryPillMuted,
          ]}
          onPress={handleNext}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryPillText}>
            {step === TOTAL_STEPS - 1
              ? 'Save my shelf & continue'
              : step === 1 && selectedBooks.length > 0
                ? `Add ${selectedBooks.length} ${selectedBooks.length === 1 ? 'book' : 'books'} & continue`
                : 'Next'}
          </Text>
        </TouchableOpacity>

        {step === 0 && (
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('SignupLogin', { fromOnboarding: true, initialMode: 'login' })
            }
            style={styles.secondaryStepBtn}
          >
            <Text style={styles.secondaryStepText}>Already have an account? Log in</Text>
          </TouchableOpacity>
        )}

        {step > 0 && (
          <TouchableOpacity onPress={handleSkipStep} style={styles.secondaryStepBtn}>
            <Text style={styles.secondaryStepText}>Not now</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
};

export default OnboardingScreen;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.primaryBlackHex,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.space_20,
      paddingTop: SPACING.space_12,
      paddingBottom: SPACING.space_8,
    },
    circleNavBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: COLORS.primaryDarkGreyHex,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dot: {
      height: 6,
      borderRadius: 3,
    },
    dotActive: {
      width: 18,
      backgroundColor: COLORS.primaryOrangeHex,
    },
    dotInactive: {
      width: 6,
      backgroundColor: COLORS.primaryGreyHex,
    },
    skipText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_14,
    },
    body: {
      flex: 1,
      paddingHorizontal: SPACING.space_20,
      paddingTop: SPACING.space_12,
    },
    scrollContent: {
      paddingBottom: SPACING.space_24,
    },
    kicker: {
      color: COLORS.primaryOrangeHex,
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: 11,
      letterSpacing: 1.4,
      marginBottom: 6,
    },
    heading: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: 26,
      lineHeight: 32,
      marginBottom: SPACING.space_8,
    },
    subheading: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_14,
      lineHeight: 20,
      marginBottom: SPACING.space_20,
    },
    vibeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    vibeCard: {
      width: '48%',
      height: 108,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: 'transparent',
      padding: 14,
      justifyContent: 'flex-start',
      overflow: 'hidden',
      position: 'relative',
    },
    vibeCardActive: {
      borderColor: '#FFFFFF',
    },
    vibeTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingRight: 34,
    },
    vibeCoverImage: {
      position: 'absolute',
      right: -6,
      bottom: -8,
      width: 52,
      height: 76,
      borderRadius: 6,
      transform: [{ rotate: '14deg' }],
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 4,
    },
    vibeCheckBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    vibeLabel: {
      color: '#FFFFFF',
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_16,
    },
    vibeSub: {
      color: 'rgba(255,255,255,0.85)',
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: 11,
      marginTop: 4,
      maxWidth: '64%',
    },
    chipScroll: {
      height: 40,
      flexGrow: 0,
      flexShrink: 0,
      marginBottom: SPACING.space_16,
    },
    chipRow: {
      alignItems: 'center',
      gap: 8,
      paddingRight: 12,
    },
    filterChip: {
      height: 36,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 14,
      borderRadius: 9999,
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
    },
    filterChipActive: {
      backgroundColor: COLORS.primaryOrangeHex,
      borderColor: COLORS.primaryOrangeHex,
    },
    filterChipText: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: 13,
    },
    filterChipTextActive: {
      color: '#FFFFFF',
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    spotifySearchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
      borderRadius: 10,
      paddingHorizontal: SPACING.space_12,
      paddingVertical: 10,
      marginBottom: SPACING.space_18,
      gap: 10,
    },
    spotifySearchInput: {
      flex: 1,
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_14,
      paddingVertical: 0,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    emptySearchText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_14,
      textAlign: 'center',
    },
    bookRow: {
      gap: 12,
      marginBottom: SPACING.space_16,
    },
    bookTile: {
      width: '31%',
    },
    bookCoverWrap: {
      position: 'relative',
      marginBottom: 6,
    },
    bookCover: {
      width: '100%',
      aspectRatio: 2 / 3,
      borderRadius: 8,
      backgroundColor: COLORS.primaryDarkGreyHex,
    },
    bookCoverSelected: {
      opacity: 0.78,
      borderWidth: 2,
      borderColor: COLORS.primaryOrangeHex,
    },
    bookPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
    },
    bookCheckBadge: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: COLORS.primaryOrangeHex,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 4,
      elevation: 4,
    },
    bookTitle: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: 12,
      lineHeight: 16,
    },
    optionList: {
      gap: 12,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: COLORS.primaryGreyHex,
      padding: SPACING.space_16,
    },
    optionCardActive: {
      borderColor: COLORS.primaryOrangeHex,
      backgroundColor: 'rgba(209, 120, 66, 0.12)',
    },
    optionTitle: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_16,
    },
    optionSub: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      marginTop: 2,
    },
    customGoalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 12,
    },
    customGoalInput: {
      width: 68,
      backgroundColor: COLORS.primaryBlackHex,
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_16,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
      paddingHorizontal: 10,
      paddingVertical: 8,
      textAlign: 'center',
    },
    unitPill: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 9999,
      backgroundColor: COLORS.primaryBlackHex,
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
    },
    unitPillActive: {
      backgroundColor: COLORS.primaryOrangeHex,
      borderColor: COLORS.primaryOrangeHex,
    },
    unitPillText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: 12,
    },
    unitPillTextActive: {
      color: '#FFFFFF',
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    notifPreviewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
      padding: SPACING.space_15,
      marginBottom: SPACING.space_20,
    },
    notifIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: COLORS.primaryBlackHex,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    notifAppName: {
      color: COLORS.primaryOrangeHex,
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: 10,
      letterSpacing: 1,
      marginBottom: 2,
    },
    notifBody: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: 13,
      lineHeight: 18,
    },
    presetEmoji: {
      fontSize: 22,
    },
    footer: {
      paddingHorizontal: SPACING.space_20,
      paddingTop: SPACING.space_12,
      paddingBottom: SPACING.space_18,
    },
    primaryPillBtn: {
      backgroundColor: COLORS.primaryOrangeHex,
      borderRadius: 9999,
      paddingVertical: 15,
      alignItems: 'center',
    },
    primaryPillMuted: {
      backgroundColor: COLORS.primaryGreyHex,
    },
    primaryPillText: {
      color: '#FFFFFF',
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_16,
    },
    secondaryStepBtn: {
      marginTop: SPACING.space_12,
      alignItems: 'center',
      paddingVertical: 4,
    },
    secondaryStepText: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_14,
    },
  });