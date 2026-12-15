import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
  ToastAndroid,
  Animated,
  FlatList,
  Dimensions,
  Image,
  Linking,
} from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';
import Toast from 'react-native-toast-message';
import Ionicons from '@expo/vector-icons/Ionicons';
import Spotlights from '../components/Spotlights';
import instance from '../../../services/axios';
import requests from '../../../services/requests';
import {useStore} from '../../../store/store';
import {
  BORDERRADIUS,
  COLORS,
  FONTFAMILY,
  FONTSIZE,
  SPACING,
} from '../../../theme/theme';
import StreakCelebration from '../../../components/StreakCelebration';
import GlassEffect from '../../../components/GlassEffect';
import { useTabBarScroll } from '../../../contexts/TabBarScrollContext';
import HeaderBar from '../../../components/HeaderBar';
import CoffeeCard from '../../../components/CoffeeCard';
import Banner from '../components/Banner';
import Mascot from '../../../components/Mascot';
import FloatingIcon from '../../bookshop/components/FloatingIcon';
import { useCity } from '../../../contexts/CityContext';
import { convertHttpToHttps } from '../../../utils/convertHttpToHttps';
import SeasonalRecommendations from '../components/SeasonalRecommendations';
import StreakWeeklyProgress from '../../readingInsights/components/StreakWeeklyProgress';
import CurrentReadsSection from '../../readingInsights/components/currentReads/CurrentReadsSection';
import MerchShopBanner from '../../../components/MerchShopBanner';
import ChallengesBanner from '../components/ChallengesBanner';
import { useTheme } from '../../../contexts/ThemeContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import FriendActivityPreview from '../components/FriendActivityPreview';
import { ResponsiveContainer } from '../../../utils/responsive';
import { HolidayGreetingBanner, SnowOverlay } from '../../../seasonal/christmas';

interface Spotlight {
  Id: string | number;
  WorkId?: number;
  Photo: string;
  Name: string;
  Authors?: string;
  Genres?: string;
  Publisher?: string;
  badgeType?: 'partner_exclusive' | 'publisher_spotlight' | 'biblo_pick' | 'indie_spotlight' | 'arc_live' | 'giveaway_live';
  badgeText?: string;
  hasActiveArc?: boolean;
  arcId?: number | null;
  hasActiveGiveaway?: boolean;
  giveawayId?: number | null;
}

const HomeScreen = ({navigation}: any) => {
  //useStore variables
  const userDetails = useStore((state) => state.userDetails);
  const addToCart = useStore((state: any) => state.addToCart);
  const calculateCartPrice = useStore((state: any) => state.calculateCartPrice);
  const CartList = useStore((state: any) => state.CartList);
  const unreadNotificationCount = useStore((state: any) => state.unreadNotificationCount);

  //useState variables
  const [bookList, setBookList] = useState<any>([]);
  const [spotlights, setSpotlights] = useState<Spotlight[]>([]);
  const [loading, setLoading] = useState(true);
  const [booksLoading, setBooksLoading] = useState(true);
  const [currentStreak, setCurrentStreak] = useState(1);
  const [streakFreezes, setStreakFreezes] = useState<number | null>(null);
  const [latestUpdateTime, setLatestUpdateTime] = useState<string | null>(null);
  const { onScroll: onTabBarScroll } = useTabBarScroll();
  const [showConfetti, setShowConfetti] = useState(false);

  const ListRef: any = useRef<FlatList>();
  const scrollViewRef = useRef(null);
  const scrollOffset = useRef(new Animated.Value(0)).current;
  const { COLORS, scheme } = useTheme();
  const styles = useMemo(() => createStyles(COLORS, scheme), [COLORS, scheme]);

  const { selectedCity, latitude, longitude, isFromIndia } = useCity();

  const CoffeeCardAddToCart = ({
    id,
    name,
    photo,
    type,
    prices,                
  }: any) => {
    addToCart({
      id,
      name,
      photo,
      type,
      prices,
    });
    calculateCartPrice();
    if (Platform.OS == 'android') {
      ToastAndroid.showWithGravity(
        `${name} is Added to Cart`,
        ToastAndroid.SHORT,
        ToastAndroid.CENTER,
      );
    }
    else {
      Toast.show({
        type: 'info',
        text1: `${name} is Added to Cart`,
        visibilityTime: 2000,
        autoHide: true,
        position: 'bottom',
        bottomOffset: 100,
      });
    }
  };

  useEffect(() => {
    async function fetchBookList() {
      try {
        const response = await instance(requests.getBooks+'All');
        const responseData = response.data;
        setBookList(responseData.data);
        setBooksLoading(false);
      } catch (error) {
        console.error('Error fetching book list:', error);
      }
    }
    fetchBookList();
  }, []);

  useEffect(() => {
    async function getSpotlights() {
      try {
        const response = await instance(requests.getSpotlight);
        const responseData = response.data;
        setSpotlights(responseData.data);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching spotlights:', error);
      }
    }
  
    getSpotlights();
  }, []);

  useEffect(() => {
    async function fetchCurrentStreak() {
      try {
        const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const response = await instance(`${requests.fetchReadingStreak}?timezone=${userTimezone}`, {
          headers: {
            Authorization: `Bearer ${userDetails[0].accessToken}`,
          },
        });
        const data = response.data.data;
        if (data) {
          setCurrentStreak(data.currentStreak);
          setStreakFreezes(data.streakFreezes ?? 0);
          setLatestUpdateTime(data.latestUpdateTime);
        }
      } catch (error) {
        console.error('Error fetching streak:', error);
      }
    }
  
    fetchCurrentStreak();
  }, [currentStreak]);

  return (
    <SafeAreaView style={styles.ScreenContainer} edges={['top', 'left', 'right']}>

      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={COLORS.primaryBlackHex} />
      <SnowOverlay />
      {showConfetti && <ConfettiCannon count={200} origin={{ x: -10, y: 0 }} />}

      <Animated.ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.ScrollViewFlex}
        contentOffset={{ x: 0, y: scrollOffset }}
        onScroll={onTabBarScroll}
        scrollEventThrottle={16}>
        <ResponsiveContainer>
          {/* App Header-with redundant notification setup */}
          <HeaderBar 
            showLogo 
            rightComponent={
              <View style={styles.headerRightContainer}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('Stats')}
                >
                  <GlassEffect
                    glassStyle="clear"
                    intensity={30}
                    borderRadius={15}
                    style={styles.headerStreakBadge}
                  >
                    <Text style={styles.headerStreakText}>🔥 {currentStreak || 0}</Text>
                    <View style={styles.headerBadgeDivider} />
                    <Text style={styles.headerFreezeText}>❄️ {streakFreezes ?? 0}</Text>
                  </GlassEffect>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => navigation.navigate('Notifications')}
                  style={{ position: 'relative' }}
                >
                  <Ionicons name="notifications" size={24} color={COLORS.primaryWhiteHex} />
                  {unreadNotificationCount > 0 && (
                    <View style={styles.notificationBadge}>
                      <Text style={styles.notificationBadgeText}>
                        {unreadNotificationCount > 9 ? "9+" : unreadNotificationCount}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            }
          />

          <HolidayGreetingBanner />

          <StreakWeeklyProgress userDetails={userDetails} onFullWeekComplete={() => setShowConfetti(true)} />

          <Banner />

          <CurrentReadsSection />
   
          <FriendActivityPreview />

          {/* Spotlight Section */}
          <Spotlights spotlights={spotlights} />

          {/* Checkout city's library (Domestic only) */}
          {isFromIndia !== false && (
            <View style={styles.bookshopSection}>
              <View style={styles.headerContainer}>
                <Text style={styles.bookshopText}>Library</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Library')}>
                  <Text style={styles.seeMoreText}>See More</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                {...bookList.length === 0 && styles.hidden}
                ref={ListRef}
                horizontal
                ListEmptyComponent={
                  <View style={styles.EmptyListContainer}>
                    <Text style={styles.infoText}>No Books found</Text>
                  </View>
                }
                showsHorizontalScrollIndicator={false}
                data={bookList}
                contentContainerStyle={styles.FlatListContainer}
                keyExtractor={item => item.BookId}
                renderItem={({item}) => {
                  return (
                    <TouchableOpacity
                      onPress={() => {
                        navigation.push('Details', {
                          id: item.BookId,
                          type: "Book",
                        });
                      }}>
                      <CoffeeCard
                        id={item.BookId}
                        name={item.BookName}
                        photo={convertHttpToHttps(item.BookPhoto)}
                        type="Book"
                        price={item.BookPrice}
                        averageRating={item.BookAverageRating}
                        ratingCount={item.BookRatingCount}
                        buttonPressHandler={CoffeeCardAddToCart}
                      />
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          )}

          <SeasonalRecommendations latitude={latitude} longitude={longitude} />

          {/* Checkout merch shop */}
          {/* <MerchShopBanner title='Check Out Our Exclusive Merch!' description='Browse our latest merchandise, only for book lovers like you.' /> */}

          {/* biblo jan and made with love in India */}
          <View style={styles.welcomeMascot}>
            <Mascot emotion="pendingBooks"/>
            <Text style={styles.welcomeMessage}>From India, with love for readers</Text>
          </View>
        </ResponsiveContainer>
      </Animated.ScrollView>
      {CartList.length > 0 && isFromIndia !== false && <FloatingIcon />}
    </SafeAreaView>
  );
};

const createStyles = (COLORS: any, scheme: string = 'dark') => StyleSheet.create({
  hidden: {
    display: 'none',
  },
  ScreenContainer: {
    flex: 1,
    backgroundColor: COLORS.primaryBlackHex,
  },
  ScrollViewFlex: {
    flexGrow: 1,
  },
  infoText: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_16,
    color: COLORS.primaryLightGreyHex,
    marginBottom: SPACING.space_4,
  },
  FlatListContainer: {
    gap: SPACING.space_20,
    paddingVertical: SPACING.space_20,
    paddingHorizontal: SPACING.space_30,
  },
  EmptyListContainer: {
    width: Dimensions.get('window').width - SPACING.space_30 * 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.space_36 * 3.6,
  },
  bookshopSection: {
    backgroundColor: COLORS.primaryDarkGreyHex,
    marginTop: SPACING.space_24,
    marginBottom: SPACING.space_24,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: SPACING.space_10,
  },
  bookshopText: {
    fontSize: FONTSIZE.size_20,
    fontFamily: FONTFAMILY.poppins_bold,
    color: COLORS.primaryLightGreyHex,
  },
  seeMoreText: {
    fontSize: FONTSIZE.size_16,
    fontFamily: FONTFAMILY.poppins_regular,
    color: COLORS.primaryOrangeHex,
    paddingRight: SPACING.space_10,
  },
  welcomeMascot: {
    opacity: 0.5,
    marginTop: SPACING.space_32,
    marginBottom: SPACING.space_36,
    bottom: 40,
  },
  welcomeMessage: {
    fontSize: FONTSIZE.size_18,
    fontFamily: FONTFAMILY.poppins_semibold,
    textAlign: 'center',
    color: COLORS.primaryWhiteHex,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.space_12,
  },
  headerStreakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: scheme === 'light'
      ? (Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.65)' : COLORS.secondaryDarkGreyHex)
      : (Platform.OS === 'ios' ? 'rgba(30, 33, 40, 0.45)' : COLORS.secondaryDarkGreyHex),
    borderWidth: 1,
    borderColor: scheme === 'light' ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.12)',
    borderRadius: BORDERRADIUS.radius_15,
    paddingHorizontal: SPACING.space_10,
    paddingVertical: SPACING.space_4,
    gap: SPACING.space_8,
  },
  headerStreakText: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_12,
    color: COLORS.primaryOrangeHex,
  },
  headerBadgeDivider: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  headerFreezeText: {
    fontFamily: FONTFAMILY.poppins_semibold,
    fontSize: FONTSIZE.size_12,
    color: '#38BDF8',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  notificationBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
});

export default HomeScreen;