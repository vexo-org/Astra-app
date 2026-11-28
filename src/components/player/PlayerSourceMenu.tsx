import type { VideoTrack } from '../../lib/player/useRNVPlayer';
import { memo, useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import {
  formatBitrate,
  getQualityIconName,
} from '../../lib/player/playbackQuality';
import type { Stream } from '../../lib/providers/types';
import { PlayerMenuRow } from './PlayerMenuRow';

interface MenuItem {
  key: string;
  title: string;
  detail?: string;
  quality?: string;
  tags?: string[];
  icon: Parameters<typeof PlayerMenuRow>[0]['icon'];
  iconSet?: Parameters<typeof PlayerMenuRow>[0]['iconSet'];
  stream?: Stream;
  track?: VideoTrack | null;
}

interface MenuColumnProps {
  items: MenuItem[];
  selectedKey: string;
  title: string;
  message?: string;
  accentColor: string;
  onSelect: (item: MenuItem) => void;
  onTVFocus?: () => void;
}

const MenuColumn = memo(
  function MenuColumn({
    items,
    selectedKey,
    title,
    message,
    accentColor,
    onSelect,
    onTVFocus,
  }: MenuColumnProps) {
    const renderItem = useCallback(
      ({ item }: { item: MenuItem }) => (
        <PlayerMenuRow
          title={item.title}
          detail={item.detail}
          quality={item.quality}
          tags={item.tags}
          icon={item.icon}
          iconSet={item.iconSet}
          selected={item.key === selectedKey}
          accentColor={accentColor}
          onTVFocus={onTVFocus}
          onPress={() => onSelect(item)}
        />
      ),
      [selectedKey, accentColor, onSelect, onTVFocus],
    );

    const header = (
      <>
        <Text style={styles.columnHeader}>{title}</Text>
        {message ? <Text style={styles.columnMessage}>{message}</Text> : null}
      </>
    );

    return (
      <View style={styles.column}>
        <FlatList
          data={items}
          renderItem={renderItem}
          keyExtractor={(item) => item.key}
          extraData={selectedKey}
          ListHeaderComponent={header}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  },
);

interface PlayerSourceMenuProps {
  streams: Stream[];
  selectedStreamIndex: number;
  videoTracks: VideoTrack[];
  selectedQualityHeight: number | null;
  accentColor: string;
  onSelectStream: (index: number) => void;
  onSelectQuality: (track: VideoTrack | null) => void;
  onTVFocus?: () => void;
}

export const PlayerSourceMenu = memo(
  function PlayerSourceMenu({
    streams,
    selectedStreamIndex,
    videoTracks,
    selectedQualityHeight,
    accentColor,
    onSelectStream,
    onSelectQuality,
    onTVFocus,
  }: PlayerSourceMenuProps) {
    const servers = useMemo<MenuItem[]>(
      () =>
        streams.map((stream, index) => {
          const rawTags = Array.isArray(stream.tags)
            ? stream.tags
            : typeof stream.tag === 'string'
              ? [stream.tag]
              : [];
          return {
            key: `server_${index}_${stream.link.slice(0, 30)}`,
            title: stream.server || `Server ${index + 1}`,
            quality: stream.quality ? `${stream.quality}p` : undefined,
            tags: rawTags,
            icon: 'dns-outline',
            stream,
          };
        }),
      [streams],
    );

    const qualities = useMemo<MenuItem[]>(() => {
      if (videoTracks.length === 0) return [];
      // What Auto is currently playing, e.g. "1080p" (RNV flags the active
      // format with `selected`, even in Auto).
      const activeTrack = videoTracks.find((t) => t.selected);
      const activeResolution = activeTrack?.size?.height
        ? `${activeTrack.size.height}p`
        : undefined;
      const items: MenuItem[] = videoTracks.map((track, idx) => {
        const h = track.size.height;
        const bitrate = formatBitrate(
          track.peakBitrate ?? track.averageBitrate ?? track.bitrate,
        );
        return {
          key: `track_${track.id}_${idx}`,
          title: h ? `${h}p` : track.size.width ? `${track.size.width}p` : `Track ${idx + 1}`,
          detail: [
            bitrate,
            track.size.width && track.size.height
              ? `${track.size.width}x${track.size.height}`
              : null,
            track.codecs ? track.codecs : null,
            track.frameRate ? `${Math.round(track.frameRate)} fps` : null,
            track.videoRange && track.videoRange !== 'sdr'
              ? track.videoRange.toUpperCase()
              : null,
          ]
            .filter(Boolean)
            .join(' · '),
          icon: getQualityIconName(h),
          iconSet: 'material',
          track,
        };
      });

      if (videoTracks.length > 1) {
        items.unshift({
          key: 'auto_quality',
          title: 'Auto',
          detail:
            selectedQualityHeight === null && activeResolution
              ? `Adaptive bitrate · ${activeResolution}`
              : 'Adaptive bitrate',
          icon: 'tune',
          iconSet: 'material',
          track: null,
        });
      }
      return items;
    }, [videoTracks, selectedQualityHeight]);

    const handleServerSelect = useCallback(
      (item: MenuItem) => {
        const idx = servers.findIndex((s) => s.key === item.key);
        if (idx >= 0) {
          onSelectStream(idx);
          onTVFocus?.();
        }
      },
      [servers, onSelectStream, onTVFocus],
    );

    const handleQualitySelect = useCallback(
      (item: MenuItem) => {
        if ('track' in item) {
          onSelectQuality(item.track ?? null);
          onTVFocus?.();
        }
      },
      [onSelectQuality, onTVFocus],
    );

    const selectedServerKey = servers[selectedStreamIndex]?.key ?? '';
    const selectedQualityKey =
      selectedQualityHeight === null
        ? 'auto_quality'
        : (qualities.find((q) => q.track?.size.height === selectedQualityHeight)?.key ??
          qualities[0]?.key ??
          'auto_quality');

    return (
      <View style={styles.container}>
        <MenuColumn
          items={servers}
          selectedKey={selectedServerKey}
          title="Server"
          accentColor={accentColor}
          onSelect={handleServerSelect}
          onTVFocus={onTVFocus}
        />
        <View style={styles.divider} />
        <MenuColumn
          items={qualities}
          selectedKey={selectedQualityKey}
          title="Quality"
          message={
            videoTracks.length === 0
              ? 'No quality options reported for this stream'
              : videoTracks.length === 1
                ? 'This stream has a single quality'
                : undefined
          }
          accentColor={accentColor}
          onSelect={handleQualitySelect}
          onTVFocus={onTVFocus}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingTop: 8,
    gap: 8,
  },
  column: {
    flex: 1,
  },
  columnHeader: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
    marginTop: 4,
  },
  columnMessage: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  divider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 2,
  },
});