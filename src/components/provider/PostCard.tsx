import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../../lib/navigation/navigationRef';
import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/AppContext';
import type { Post } from '../../lib/providers/types';
import { radii, spacing } from '../../theme';
import { TVFocusable } from '../tv';

interface PostCardProps {
  post: Post;
  providerValue: string;
  width?: number;
  showTitle?: boolean;
  subtitle?: string;
  aspectRatio?: number | string;
  selected?: boolean;
  selectionMode?: boolean;
  interactive?: boolean;
  onLongPress?: () => void;
}

export function normalizeAspectRatio(raw?: number | string): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.max(0.4, Math.min(3, raw));
  }
  if (typeof raw === 'string') {
    if (raw.includes(':')) {
      const [wStr, hStr] = raw.split(':');
      const w = Number(wStr);
      const h = Number(hStr);
      if (w > 0 && h > 0) return Math.max(0.4, Math.min(3, w / h));
    } else {
      const val = Number(raw);
      if (Number.isFinite(val) && val > 0) return Math.max(0.4, Math.min(3, val));
    }
  }
  return 2 / 3;
}

const PostCard = memo(function PostCard({
  post,
  providerValue,
  width = 150,
  showTitle = true,
  subtitle,
  aspectRatio,
  selected,
  selectionMode,
  interactive = true,
  onLongPress,
}: PostCardProps) {
  const { colors, accent } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const ratio = useMemo(() => normalizeAspectRatio(aspectRatio ?? post.aspectRatio), [aspectRatio, post.aspectRatio]);
  const posterHeight = Math.round(width / ratio);
  const cornerRadius = post.borderRadius ?? radii.lg;

  const openDetails = () => {
    if (!interactive) return;
    navigation.navigate('Info', {
      link: post.link,
      provider: post.provider || providerValue,
      title: post.title,
      poster: post.image || '',
    });
  };

  const content = (
    <>
      <View
        style={[
          styles.poster,
          {
            height: posterHeight,
            borderRadius: cornerRadius,
            backgroundColor: colors.surfaceAlt,
            borderColor: selected ? accent.color : colors.border,
            borderWidth: selected ? 2.5 : 1,
          },
        ]}>
        {post.image ? (
          <Image
            source={{ uri: post.image }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={180}
          />
        ) : (
          <LinearGradient
            colors={['#25253A', '#10101A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}>
            <View style={styles.placeholderIcon}>
              <Ionicons name="film-outline" size={28} color="rgba(255,255,255,0.38)" />
            </View>
          </LinearGradient>
        )}

        {(post.tag || post.cornerTag) && (
          <View style={styles.topRow}>
            {post.tag ? (
              <View style={[styles.tagBadge, { backgroundColor: 'rgba(0,0,0,0.68)' }]}>
                <Text style={styles.tagText} numberOfLines={1}>
                  {post.tag}
                </Text>
              </View>
            ) : null}
            {post.cornerTag ? (
              <View style={[styles.cornerBadge, { backgroundColor: accent.color }]}>
                <Text style={[styles.cornerText, { color: accent.gradient[1] }]} numberOfLines={1}>
                  {post.cornerTag}
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {selectionMode ? (
          <View
            style={[
              styles.selectionCircle,
              {
                borderColor: selected ? accent.color : 'rgba(255,255,255,0.72)',
                backgroundColor: selected ? accent.color : 'rgba(0,0,0,0.42)',
              },
            ]}>
            {selected ? <Ionicons name="checkmark" size={16} color="#08080F" /> : null}
          </View>
        ) : null}
      </View>

      {showTitle ? (
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {post.title}
        </Text>
      ) : null}
      {subtitle && subtitle.trim().length > 0 ? (
        <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </>
  );

  if (!interactive) {
    return <View style={{ width }}>{content}</View>;
  }

  return (
    <TVFocusable
      accessibilityRole="button"
      accessibilityLabel={`Open ${post.title}`}
      onPress={openDetails}
      onLongPress={onLongPress}
      borderRadius={12}
      focusBorderColor={accent.color}
      style={{ width }}>
      {content}
    </TVFocusable>
  );
});

const styles = StyleSheet.create({
  poster: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  placeholderIcon: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    right: spacing.xs,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 4,
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: radii.sm,
    maxWidth: '70%',
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  cornerBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  cornerText: {
    fontSize: 10,
    fontWeight: '900',
  },
  selectionCircle: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    letterSpacing: 0.5,
    marginTop: 7,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 14,
    marginTop: 1,
  },
});

export default PostCard;