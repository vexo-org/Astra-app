import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { formatTime } from '../../lib/player/subtitles';
import type { PlayerEpisodeItem } from '../../lib/player/upNext';
import { TVFocusable } from '../tv/TVFocusable';

interface PlayerEpisodeSidebarProps {
  visible: boolean;
  slideAnim: Animated.Value;
  episodes: PlayerEpisodeItem[];
  currentEpisodeId?: string;
  progressMap: Record<string, { positionSeconds: number; durationSeconds: number }>;
  accentColor: string;
  onClose: () => void;
  onSelectEpisode: (episode: PlayerEpisodeItem) => void;
}

export const PlayerEpisodeSidebar = memo(
  function PlayerEpisodeSidebar({
    visible,
    slideAnim,
    episodes,
    currentEpisodeId,
    progressMap,
    accentColor,
    onClose,
    onSelectEpisode,
  }: PlayerEpisodeSidebarProps) {
    if (!visible) return null;

    const translateX: ViewStyle = {
      transform: [{ translateX: slideAnim }],
    };

    return (
      <View style={styles.backdrop} pointerEvents="box-none">
        <Pressable style={styles.backdropPress} onPress={onClose} />
        <Animated.View style={[styles.drawer, translateX]}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Ionicons name="film-outline" size={20} color={accentColor} />
              <Text style={styles.headerTitle}>Episodes</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{episodes.length}</Text>
              </View>
            </View>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Close episodes drawer"
              onPress={onClose}
              borderRadius={18}
              style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="rgba(255,255,255,0.85)" />
            </TVFocusable>
          </View>

          <Animated.ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}>
            {episodes.map((ep, idx) => {
              const isActive = ep.id === currentEpisodeId;
              const prog = progressMap[ep.id];
              const watchRatio =
                prog && prog.durationSeconds > 0
                  ? Math.min(1, prog.positionSeconds / prog.durationSeconds)
                  : 0;
              const label = `Episode ${ep.episodeNumber ?? idx + 1}`;
              const durLabel = ep.durationSeconds
                ? ` · ${formatTime(ep.durationSeconds)}`
                : '';

              return (
                <TVFocusable
                  key={ep.id}
                  accessibilityLabel={`${label}: ${ep.title}${isActive ? ', currently playing' : ''}`}
                  onPress={() => onSelectEpisode(ep)}
                  borderRadius={12}
                  hasTVPreferredFocus={isActive}
                  style={[
                    styles.episodeRow,
                    isActive && {
                      backgroundColor: `${accentColor}1A`,
                      borderColor: accentColor,
                    },
                  ]}>
                  <View style={styles.episodeNumberBox}>
                    <Text
                      style={[
                        styles.episodeNumberText,
                        { color: isActive ? accentColor : 'rgba(255,255,255,0.6)' },
                      ]}>
                      {ep.episodeNumber ?? idx + 1}
                    </Text>
                  </View>

                  <View style={styles.episodeBody}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.episodeTitle,
                        { color: isActive ? accentColor : '#FFFFFF' },
                      ]}>
                      {ep.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.episodeMeta}>
                      {`${label}${durLabel}`}
                    </Text>
                    {ep.description ? (
                      <Text numberOfLines={2} style={styles.episodeDesc}>
                        {ep.description}
                      </Text>
                    ) : null}
                    {watchRatio > 0 && !isActive ? (
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${watchRatio * 100}%`,
                              backgroundColor: accentColor,
                            },
                          ]}
                        />
                      </View>
                    ) : null}
                  </View>

                  {isActive ? (
                    <Ionicons name="volume-high" size={18} color={accentColor} />
                  ) : ep.thumbnailUri ? (
                    <Image
                      source={{ uri: ep.thumbnailUri }}
                      style={styles.episodeThumb}
                      contentFit="cover"
                    />
                  ) : null}
                </TVFocusable>
              );
            })}
          </Animated.ScrollView>
        </Animated.View>
      </View>
    );
  },
);

const absoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

const styles = StyleSheet.create({
  backdrop: {
    ...absoluteFill,
    zIndex: 50,
  },
  backdropPress: {
    ...absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 340,
    maxWidth: '82%',
    backgroundColor: '#121212F7',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.12)',
    paddingTop: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  countBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  countText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 12,
    gap: 8,
  },
  episodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.035)',
  },
  episodeNumberBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodeNumberText: {
    fontSize: 13,
    fontWeight: '800',
  },
  episodeBody: {
    flex: 1,
    gap: 2,
  },
  episodeTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  episodeMeta: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '500',
  },
  episodeDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    marginTop: 2,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginTop: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: 3,
    borderRadius: 2,
  },
  episodeThumb: {
    width: 44,
    height: 28,
    borderRadius: 6,
  },
});