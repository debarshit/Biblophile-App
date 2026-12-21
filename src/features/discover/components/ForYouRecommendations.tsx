import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BORDERRADIUS, FONTFAMILY, FONTSIZE, SPACING } from '../../../theme/theme';
import { useTheme } from '../../../contexts/ThemeContext';
import { useStore } from '../../../store/store';
import instance from '../../../services/axios';
import requests from '../../../services/requests';
import { convertHttpToHttps } from '../../../utils/convertHttpToHttps';

interface ForYouItem {
  bookId: string;
  title: string;
  photo: string;
  badge?: string;
}

const VIBE_EMOTION_MAP: Record<string, number> = {
  atmospheric: 7,
  'fast-paced': 6,
  cozy: 1,
  complex: 5,
  bittersweet: 2,
  worldbuilding: 6,
};

const normalizeRec = (b: any, badge?: string): ForYouItem | null => {
  const bookId = String(b?.bookId || b?.BookId || b?.id || '');
  if (!bookId || bookId === 'undefined' || bookId === 'null') return null;
  return {
    bookId,
    title: b?.title || b?.BookName || b?.ProductName || b?.name || 'Recommended Book',
    photo: b?.photo || b?.BookPhoto || b?.ProductPhoto || b?.imagelink_square || '',
    badge,
  };
};

const ForYouRecommendations = () => {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const navigation = useNavigation<any>();
  const onboardingData = useStore((s: any) => s.onboardingData);

  const [items, setItems] = useState<ForYouItem[]>([]);
  const [subtitle, setSubtitle] = useState('Blended from your taste & popular on Biblophile');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadBlend = async () => {
      try {
        const [hotRes, historyRes] = await Promise.allSettled([
          instance.get(requests.fetchHotRecommendations),
          instance.get(requests.fetchSimilarToYourReads),
        ]);

        const hotRaw: any[] =
          hotRes.status === 'fulfilled' ? hotRes.value.data?.data?.items || [] : [];
        const historyRaw: any[] =
          historyRes.status === 'fulfilled' ? historyRes.value.data?.data?.items || [] : [];

        let personalRaw: any[] = historyRaw;
        let personalBadge = 'Your Taste';

        if (personalRaw.length > 0) {
          if (mounted) {
            setSubtitle('Blended from your reads & popular on Biblophile');
          }
        } else {
          // Cold start: pull from onboarding vibes & include seeded picks if any
          const vibes: string[] = onboardingData?.vibes || [];
          const seeded: any[] = onboardingData?.seededBooks || [];
          const emotionIds = vibes
            .map((v) => VIBE_EMOTION_MAP[v])
            .filter((id): id is number => typeof id === 'number');

          let vibeItems: any[] = [];
          if (emotionIds.length > 0) {
            try {
              const vibeRes = await instance.get(requests.getFilteredRecommendations, {
                params: { moods: emotionIds.slice(0, 2).join(','), match: 'any' },
              });
              vibeItems = vibeRes.data?.data?.items || [];
            } catch {
              vibeItems = [];
            }
          }

          personalRaw = [...vibeItems, ...seeded];
          personalBadge = vibes.length > 0 ? 'Your Vibes' : 'Picked';
          if (mounted) {
            setSubtitle(
              vibes.length > 0 || seeded.length > 0
                ? 'Blended from your onboarding taste & popular picks'
                : 'Popular on Biblophile right now',
            );
          }
        }

        // Interleave ~2 personal : 1 popular, deduplicated by bookId
        const seen = new Set<string>();
        const blended: ForYouItem[] = [];
        let pIdx = 0;
        let hIdx = 0;

        const pushUnique = (raw: any, badge?: string) => {
          const item = normalizeRec(raw, badge);
          if (!item || seen.has(item.bookId)) return false;
          seen.add(item.bookId);
          blended.push(item);
          return true;
        };

        while (blended.length < 16 && (pIdx < personalRaw.length || hIdx < hotRaw.length)) {
          let addedPersonal = 0;
          while (addedPersonal < 2 && pIdx < personalRaw.length && blended.length < 16) {
            if (pushUnique(personalRaw[pIdx++], personalBadge)) {
              addedPersonal++;
            }
          }
          if (hIdx < hotRaw.length && blended.length < 16) {
            pushUnique(hotRaw[hIdx++], 'Popular');
          }
        }

        if (mounted) {
          setItems(blended);
        }
      } catch (err) {
        console.warn('[ForYouRecommendations] Failed to load blend:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadBlend();
    return () => {
      mounted = false;
    };
  }, [onboardingData?.vibes, onboardingData?.seededBooks]);

  if (!loading && items.length === 0) return null;

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>For You</Text>
          <Text style={styles.sectionSubtitle}>{subtitle}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={COLORS.primaryOrangeHex} />
        </View>
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={items}
          keyExtractor={(item) => item.bookId}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => navigation.push('Details', { id: item.bookId, type: 'Work' })}
              style={styles.card}
              activeOpacity={0.85}
            >
              <View style={styles.coverWrap}>
                {item.photo ? (
                  <Image
                    source={{ uri: convertHttpToHttps(item.photo) }}
                    style={styles.cover}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.cover, styles.placeholder]}>
                    <Feather name="book" size={28} color={COLORS.secondaryLightGreyHex} />
                  </View>
                )}
                {item.badge && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge}</Text>
                  </View>
                )}
              </View>
              <Text numberOfLines={2} style={styles.bookTitle}>
                {item.title}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

export default ForYouRecommendations;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    sectionContainer: {
      marginTop: SPACING.space_15,
      marginBottom: SPACING.space_10,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: SPACING.space_30,
      marginBottom: SPACING.space_12,
    },
    sectionTitle: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_18,
    },
    sectionSubtitle: {
      color: COLORS.secondaryLightGreyHex,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      marginTop: 2,
    },
    loadingWrap: {
      height: 160,
      justifyContent: 'center',
      alignItems: 'center',
    },
    listContent: {
      paddingHorizontal: SPACING.space_30,
      gap: SPACING.space_15,
    },
    card: {
      width: 120,
    },
    coverWrap: {
      position: 'relative',
      marginBottom: SPACING.space_8,
    },
    cover: {
      width: 120,
      height: 175,
      borderRadius: BORDERRADIUS.radius_10,
      backgroundColor: COLORS.primaryDarkGreyHex,
    },
    placeholder: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: COLORS.primaryGreyHex,
    },
    badge: {
      position: 'absolute',
      top: 6,
      left: 6,
      backgroundColor: 'rgba(12, 15, 20, 0.78)',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
    },
    badgeText: {
      color: '#FFFFFF',
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: 10,
    },
    bookTitle: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      lineHeight: 16,
    },
  });