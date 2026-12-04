import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../../lib/navigation/navigationRef';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../../context/AppContext';
import type { Post } from '../../lib/providers/types';
import { radii, spacing } from '../../theme';
import { AppButton } from '../common/AppButton';

interface ProviderHeroCarouselProps {
  posts: Post[];
  providerValue: string;
}

const HERO_HEIGHT = 410;
const HERO_CONTENT_BOTTOM = 22;
const AUTO_ROTATE_INTERVAL = 10000;

const HeroSlide = memo(function HeroSlide({
  post,
  providerValue,
  dragStyle,
}: {
  post: Post;
  providerValue: string;
  dragStyle: any;
}) {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();

  const openDetails = () => {
    navigation.navigate('Info', {
      link: post.link,
      provider: post.provider || providerValue,
      title: post.title,
      poster: post.image || '',
    });
  };

  const playNow = () => {
    (navigation as any).navigate('Player', {
      link: post.link,
      provider: post.provider || providerValue,
      title: post.title,
      image: post.image || '',
      sourceLink: post.link,
      type: 'movie',
    });
  };

  return (
    <Animated.View style={[{position: 'absolute', inset: 0}, dragStyle]}>
      {post.image ? (
        <Animated.Image
          key={post.image}
          entering={FadeIn.duration(450)}
          source={{ uri: post.image }}
          resizeMode="cover"
          resizeMethod="resize"
          style={{ height: '100%', width: '100%' }}
        />
      ) : (
        <LinearGradient
          colors={['#1A1A2E', '#10101A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ flex: 1 }}
        />
      )}
    </Animated.View>
  );
});

function normalizeContentTags(tags: string[] | undefined): string[] {
  if (!tags) return [];
  return tags
    .filter(t => t && t.trim())
    .map(t => t.trim())
    .filter((t, i, arr) => arr.indexOf(t) === i)
    .slice(0, 3);
}

export function ProviderHeroCarousel({
  posts,
  providerValue,
}: ProviderHeroCarouselProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const visiblePosts = posts && posts.length > 0 ? posts : null;

  const step = useCallback(
    (direction: 1 | -1) => {
      if (!visiblePosts) return;
      setActiveIndex((current) => {
        for (let offset = 1; offset <= visiblePosts.length; offset++) {
          const next =
            (current + direction * offset + visiblePosts.length * offset) %
            visiblePosts.length;
          return next;
        }
        return current;
      });
    },
    [visiblePosts],
  );

  const dragX = useSharedValue(0);
  const canSwipe = visiblePosts ? visiblePosts.length > 1 : false;

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canSwipe)
        .activeOffsetX([-15, 15])
        .failOffsetY([-12, 12])
        .onUpdate((event: any) => {
          dragX.set(event.translationX * 0.35);
        })
        .onEnd((event: any) => {
          const passed =
            Math.abs(event.translationX) > 60 ||
            Math.abs(event.velocityX) > 600;
          if (passed && visiblePosts) {
            runOnJS(step)(event.translationX < 0 ? 1 : -1);
          }
          dragX.set(withSpring(0, { damping: 20, stiffness: 220 }));
        })
        .onFinalize(() => {
          if (dragX.get() !== 0) {
            dragX.set(withSpring(0, { damping: 20, stiffness: 220 }));
          }
        }),
    [canSwipe, dragX, step, visiblePosts],
  );

  const dragStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.abs(dragX.get()) / 300, 0.35),
    transform: [{ translateX: dragX.get() }],
  }));

  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();

  // Auto-rotate only from React thread
  useEffect(() => {
    if (visiblePosts && visiblePosts.length > 1) {
      intervalRef.current = setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % visiblePosts.length);
      }, AUTO_ROTATE_INTERVAL);
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [visiblePosts]);

  if (!visiblePosts) {
    const emptyContainerStyle: import('react-native').ViewStyle = {
      backgroundColor: colors.surfaceContainer,
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
      height: HERO_HEIGHT,
      overflow: 'hidden',
      width: '100%',
    };

    return (
      <View style={styles.wrapper}>
        <View style={emptyContainerStyle}>
          <LinearGradient
            colors={[
              'rgba(0,0,0,0.2)',
              'rgba(0,0,0,0.08)',
              'rgba(0,0,0,0.72)',
              colors.background,
            ]}
            locations={[0, 0.28, 0.7, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        </View>
      </View>
    );
  }

  const hero = visiblePosts[activeIndex] as Post & { logo?: string };
  const genres = normalizeContentTags((hero as any).tags || (hero as any).genres || []);

  const openDetails = () => {
    if (!hero.link) return;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    navigation.navigate('Info', {
      link: hero.link,
      provider: hero.provider || providerValue,
      title: hero.title,
      poster: hero.image || '',
    });
  };

  const playNow = () => {
    if (!hero.link) return;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    navigation.navigate('Info', {
      link: hero.link,
      provider: hero.provider || providerValue,
      title: hero.title,
      poster: hero.image || '',
    });
  };

  const containerStyle: import('react-native').ViewStyle = {
    backgroundColor: colors.surfaceContainer,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    height: HERO_HEIGHT,
    overflow: 'hidden',
    width: '100%',
  };

  return (
    <View style={styles.wrapper}>
      <GestureDetector gesture={swipeGesture}>
        <View style={containerStyle}>
          <HeroSlide post={hero} providerValue={providerValue} dragStyle={dragStyle} />

          <LinearGradient
            colors={[
              'rgba(0,0,0,0.2)',
              'rgba(0,0,0,0.08)',
              'rgba(0,0,0,0.72)',
              colors.background,
            ]}
            locations={[0, 0.28, 0.7, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          <Animated.View
            entering={FadeInDown.delay(100).springify().damping(18).stiffness(180)}
            style={styles.content}>
            <Animated.View
              key={hero.title}
              entering={FadeIn.duration(350)}
              style={{ alignItems: 'center', width: '100%' }}>
              {hero.logo ? (
                <Image
                  source={{ uri: hero.logo }}
                  resizeMode="contain"
                  style={{ height: 94, width: 280, marginBottom: 10 }}
                />
              ) : (
                <Pressable onPress={openDetails}>
                  <Text style={styles.title} numberOfLines={2}>
                    {hero.title}
                  </Text>
                </Pressable>
              )}
              {genres.length > 0 ? (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    justifyContent: 'center',
                    marginTop: 10,
                  }}>
                  {genres.map((genre: string) => (
                    <View
                      key={genre}
                      style={{
                        backgroundColor: 'rgba(32, 28, 28, 0.82)',
                        borderColor: 'rgba(255,255,255,0.24)',
                        borderRadius: 12,
                        borderWidth: 1,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                        {genre}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.actions}>
                <AppButton
                  label="Watch now"
                  icon="play"
                  compact
                  onPress={playNow}
                  style={styles.playButton}
                />
              </View>
            </Animated.View>
          </Animated.View>

          {visiblePosts.length > 1 ? (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.dotsContainer}>
            <View style={styles.dotsRow}>
              {visiblePosts.slice(0, 6).map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    { backgroundColor: idx === activeIndex ? '#FFFFFF' : 'rgba(255,255,255,0.35)' },
                  ]}
                />
              ))}
            </View>
          </View>
          ) : null}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.lg,
    width: '100%',
  },
  content: {
    position: 'absolute',
    bottom: HERO_CONTENT_BOTTOM,
    left: 20,
    right: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 30,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
    textAlign: 'center',
    maxWidth: 300,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    justifyContent: 'center',
  },
  playButton: {
    minWidth: 140,
  },
  dotsContainer: {
    position: 'absolute',
    bottom: 9,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
