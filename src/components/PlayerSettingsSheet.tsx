import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { AudioTrack, SubtitleTrack, VideoPlayer, VideoTrack } from '../lib/player/useRNVPlayer';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown } from 'react-native-reanimated';
import { isTV } from '../lib/tv/constants';
import {
  movePlayerControl,
  normalizePlayerControlLayout,
  PLAYER_CONTROL_META,
  type PlayerControlBar,
  type PlayerControlId,
  type PlayerControlLayout,
} from '../lib/player/controlLayout';
import { formatTrackDetail, getQualityIconName } from '../lib/player/playbackQuality';
import {
  type SleepTimerOption,
  type SleepTimerState,
} from '../lib/player/sleepTimer';
import { formatTime, languageLabel, type ParsedExternalSubtitle } from '../lib/player/subtitles';
import type { Stream } from '../lib/providers/types';
import { radii, spacing } from '../theme';
import { PlayerDelayControl } from './player/PlayerDelayControl';
import { PlayerMenuRow } from './player/PlayerMenuRow';
import { PlayerSleepControl } from './player/PlayerSleepControl';
import { PlayerSourceMenu } from './player/PlayerSourceMenu';
import { PlayerSpeedControl } from './player/PlayerSpeedControl';
import SearchSubtitles from './player/SearchSubtitles';
import {
  DEFAULT_SUBTITLE_QUICK_STYLE,
  type SubtitleQuickStyle,
} from './player/PlayerSubtitleStyleEditor';
import { TVFocusable } from './tv/TVFocusable';

interface PlayerSettingsSheetProps {
  visible: boolean;
  initialTab?: SettingsTab;
  sheetType?: SettingsTab;
  onClose: () => void;
  player: VideoPlayer;
  accentColor?: string;
  streams?: Stream[];
  selectedStreamIndex?: number;
  onSelectStream?: (index: number) => void;
  videoTracks?: VideoTrack[];
  selectedQualityHeight?: number | null;
  onSelectQuality?: (track: VideoTrack | null) => void;
  onTVFocus?: () => void;
  onSelectVideoTrack?: (track: VideoTrack | null) => void;
  onSelectAudioTrack?: (track: AudioTrack | null) => void;
  onSelectSubtitleTrack?: (track: SubtitleTrack | null) => void;
  subtitleTracks?: SubtitleTrack[];
  selectedSubtitleTrack?: SubtitleTrack | null;
  externalSubtitles?: ParsedExternalSubtitle[];
  activeExternalSubtitleId?: string | null;
  onSelectExternalSubtitle?: (sub: ParsedExternalSubtitle | null) => void;
  onPickExternalSubtitleFile?: () => void;
  onAddExternalSubtitle?: (sub: { title: string; language: string | undefined; uri: string }) => void;
  searchQuery: string;
  setSearchQuery: (text: string) => void;
  subtitleDelayMs?: number;
  onSubtitleDelayChange?: (delayMs: number) => void;
  audioDelayMs?: number;
  onAudioDelayChange?: (delayMs: number) => void;
  subtitleQuickStyle?: SubtitleQuickStyle;
  onSubtitleQuickStyleChange?: (style: SubtitleQuickStyle) => void;
  playbackRate?: number;
  onPlaybackRateChange?: (speed: number) => void;
  sleepTimer?: SleepTimerState;
  sleepMinutesLeft?: number | null;
  onSleepTimerSelect?: (option: SleepTimerOption) => void;
  onSleepTimerAdjust?: (deltaMinutes: number) => void;
  showTimeRemaining?: boolean;
  onToggleTimeRemaining?: () => void;
  doubleTapSeekEnabled?: boolean;
  onToggleDoubleTapSeek?: (enabled: boolean) => void;
  skipForwardSeconds?: number;
  skipBackwardSeconds?: number;
  onSkipSecondsChange?: (forward: number, backward: number) => void;
  autoplayNext?: boolean;
  onToggleAutoplayNext?: (enabled: boolean) => void;
  activeEpisodes?: { title?: string }[];
  contentFit?: 'none' | 'cover' | 'stretch' | 'contain';
  onContentFitChange?: (fit: 'none' | 'cover' | 'stretch' | 'contain') => void;
  controlLayout?: PlayerControlLayout;
  onControlLayoutChange?: (layout: PlayerControlLayout) => void;
}

type SettingsTab = 'playback' | 'video' | 'audio' | 'subtitles' | 'layout' | 'speed' | 'server' | 'episodes' | 'sleep';
export type { SettingsTab };

const TABS: { id: SettingsTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'playback', label: 'Playback', icon: 'speedometer-outline' },
  { id: 'video', label: 'Quality', icon: 'film-outline' },
  { id: 'audio', label: 'Audio', icon: 'musical-notes-outline' },
  { id: 'subtitles', label: 'Subtitles', icon: 'text-outline' },
  { id: 'layout', label: 'Controls', icon: 'grid-outline' },
  { id: 'speed', label: 'Speed', icon: 'caret-forward-outline' },
  { id: 'server', label: 'Server', icon: 'server-outline' },
  { id: 'episodes', label: 'Episodes', icon: 'list-outline' },
  { id: 'sleep', label: 'Sleep', icon: 'timer-outline' },
];

export const PlayerSettingsSheet = memo(
  function PlayerSettingsSheet({
    visible,
    initialTab = 'playback',
    sheetType,
    onClose,
    player,
    accentColor = '#3B82F6',
    streams = [],
    selectedStreamIndex = 0,
    onSelectStream,
    selectedQualityHeight = null,
    onSelectQuality,
    onTVFocus,
    onSelectVideoTrack,
    onSelectAudioTrack,
    onSelectSubtitleTrack,
    subtitleTracks: subtitleTracksProp,
    selectedSubtitleTrack = null,
    externalSubtitles = [],
    activeExternalSubtitleId = null,
    onSelectExternalSubtitle,
    onPickExternalSubtitleFile,
    onAddExternalSubtitle,
    searchQuery,
    setSearchQuery,
    subtitleDelayMs = 0,
    onSubtitleDelayChange,
    audioDelayMs = 0,
    onAudioDelayChange,
    subtitleQuickStyle = DEFAULT_SUBTITLE_QUICK_STYLE,
    onSubtitleQuickStyleChange,
    playbackRate = 1,
    onPlaybackRateChange,
    sleepTimer,
    sleepMinutesLeft,
    onSleepTimerSelect,
    onSleepTimerAdjust,
    showTimeRemaining = false,
    onToggleTimeRemaining,
    doubleTapSeekEnabled = true,
    onToggleDoubleTapSeek,
    skipForwardSeconds = 10,
    skipBackwardSeconds = 10,
    onSkipSecondsChange,
    autoplayNext = false,
    onToggleAutoplayNext,
    activeEpisodes = [],
    contentFit = 'none',
    onContentFitChange,
    controlLayout,
    onControlLayoutChange,
  }: PlayerSettingsSheetProps) {
    const sheetTab = sheetType ?? initialTab;
    const [tab, setTab] = useState<SettingsTab>(sheetTab);

    useEffect(() => {
      if (visible) {
        setTab(sheetTab);
      }
    }, [visible, sheetTab]);

    const videoTracks = player.availableVideoTracks;
    const audioTracks = player.availableAudioTracks;
    const subtitleTracks = subtitleTracksProp ?? player.availableSubtitleTracks;

    const effectiveLayout = useMemo(
      () => controlLayout ?? normalizePlayerControlLayout(undefined),
      [controlLayout],
    );

    const handleSelectVideo = useCallback(
      (track: VideoTrack | null) => {
        player.maxResolution = track ? track.size : null;
        onSelectVideoTrack?.(track);
        onClose();
      },
      [player, onSelectVideoTrack, onClose],
    );

    const handleSelectAudio = useCallback(
      (track: AudioTrack | null) => {
        player.audioTrack = track;
        onSelectAudioTrack?.(track);
        onClose();
      },
      [player, onSelectAudioTrack, onClose],
    );

    const handleSelectSubtitle = useCallback(
      (track: SubtitleTrack | null) => {
        player.subtitleTrack = track;
        onSelectSubtitleTrack?.(track);
        onSelectExternalSubtitle?.(null);
        onClose();
      },
      [player, onSelectSubtitleTrack, onSelectExternalSubtitle, onClose],
    );

    const handleSelectStream = useCallback(
      (index: number) => {
        onSelectStream?.(index);
        onClose();
      },
      [onSelectStream, onClose],
    );

    const currentVideoTrack = useMemo(
      () =>
        videoTracks.find(
          (t) =>
            player.maxResolution &&
            t.size.width === player.maxResolution.width &&
            t.size.height === player.maxResolution.height,
        ),
      [videoTracks, player.maxResolution],
    );

    const handleMoveControl = (id: PlayerControlId, direction: 'up' | 'down') => {
      if (!onControlLayoutChange) return;
      let foundBar: PlayerControlBar | null = null;
      let foundIdx = -1;
      for (const bar of ['top', 'bottom', 'more'] as const) {
        const idx = effectiveLayout[bar].indexOf(id);
        if (idx >= 0) {
          foundBar = bar;
          foundIdx = idx;
          break;
        }
      }
      if (!foundBar) return;
      if (direction === 'up' && foundIdx > 0) {
        onControlLayoutChange(
          movePlayerControl(effectiveLayout, id, foundBar, foundIdx - 1),
        );
      } else if (direction === 'down' && foundIdx < effectiveLayout[foundBar].length - 1) {
        onControlLayoutChange(
          movePlayerControl(effectiveLayout, id, foundBar, foundIdx + 1),
        );
      }
    };

    if (!visible) return null;

    const content = (
      <>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(260)}
          style={[
            styles.sheet,
            {
              width: tab === 'speed' || tab === 'sleep' ? 520 : 640,
              maxWidth: '92%',
              height: tab === 'speed' || tab === 'sleep' ? 240 : 330,
            },
            tab === 'video' && styles.sheetVideoTab,
          ]}>
            <View
              style={{
                alignItems: 'center',
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingHorizontal: spacing.lg,
                paddingBottom: 8,
                paddingTop: 4,
              }}>
              {!sheetType && (
                <>
                  <Text style={styles.title}>Player Settings</Text>
                  <Text style={styles.subtitle}>
                    {currentVideoTrack
                      ? formatTrackDetail(currentVideoTrack)
                      : 'Adjust playback, tracks & controls'}
                  </Text>
                </>
              )}
            </View>

            {!sheetType && (
              <View style={{paddingHorizontal: spacing.lg, paddingBottom: spacing.sm}}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tabsRow}
                  style={styles.tabsScroll}>
                  {TABS.map((item) => {
                    const active = tab === item.id;
                    return (
                      <TVFocusable
                        key={item.id}
                        accessibilityLabel={`${item.label} tab`}
                        onPress={() => setTab(item.id)}
                        borderRadius={radii.pill}
                        hasTVPreferredFocus={active}
                        style={[
                          styles.tabPill,
                          {
                            backgroundColor: active ? accentColor : '#202020',
                            borderColor: active ? accentColor : '#2A2A2A',
                          },
                        ]}>
                        <Ionicons
                          name={item.icon}
                          size={15}
                          color={active ? '#0B0B12' : 'rgba(255,255,255,0.7)'}
                        />
                        <Text
                          style={[
                            styles.tabLabel,
                            {
                              color: active ? '#0B0B12' : 'rgba(255,255,255,0.7)',
                              fontWeight: active ? '800' : '600',
                            },
                          ]}>
                          {item.label}
                        </Text>
                      </TVFocusable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {tab === 'server' ? (
              <View style={styles.contentScrollVideo}>
                <PlayerSourceMenu
                  streams={streams ?? []}
                  selectedStreamIndex={selectedStreamIndex ?? 0}
                  videoTracks={videoTracks ?? []}
                  selectedQualityHeight={selectedQualityHeight ?? null}
                  accentColor={accentColor}
                  onSelectStream={onSelectStream ?? (() => {})}
                  onSelectQuality={onSelectQuality ?? (() => {})}
                  onTVFocus={onTVFocus}
                />
              </View>
            ) : null}

            {tab !== 'server' ? (
              <ScrollView
                style={[styles.contentScroll, tab === 'video' && styles.contentScrollVideo]}
                contentContainerStyle={[styles.contentContainer, tab === 'video' && styles.contentContainerVideo]}
                showsVerticalScrollIndicator={false}>
            {tab === 'playback' ? (
              <View style={styles.sectionStack}>
                {onPlaybackRateChange ? (
                  <PlayerSpeedControl
                    value={playbackRate}
                    accentColor={accentColor}
                    onChange={onPlaybackRateChange}
                  />
                ) : null}

                {sleepTimer && onSleepTimerSelect && onSleepTimerAdjust ? (
                  <PlayerSleepControl
                    timer={sleepTimer}
                    minutesLeft={sleepMinutesLeft ?? null}
                    accentColor={accentColor}
                    onSelect={onSleepTimerSelect}
                    onAdjust={onSleepTimerAdjust}
                  />
                ) : null}

                <View style={styles.togglesCard}>
                  {onToggleTimeRemaining ? (
                    <ToggleRow
                      label="Show time remaining"
                      detail="Display countdown instead of total duration"
                      value={showTimeRemaining}
                      accentColor={accentColor}
                      onToggle={() => onToggleTimeRemaining()}
                    />
                  ) : null}
                  {onToggleDoubleTapSeek ? (
                    <ToggleRow
                      label="Double-tap to seek"
                      detail={`Tap left/right edges to jump ±${skipBackwardSeconds}s / +${skipForwardSeconds}s`}
                      value={doubleTapSeekEnabled}
                      accentColor={accentColor}
                      onToggle={() => onToggleDoubleTapSeek(!doubleTapSeekEnabled)}
                    />
                  ) : null}
                  {onToggleAutoplayNext ? (
                    <ToggleRow
                      label="Autoplay next episode"
                      detail="Automatically play next episode at credits end"
                      value={autoplayNext}
                      accentColor={accentColor}
                      onToggle={() => onToggleAutoplayNext(!autoplayNext)}
                    />
                  ) : null}
                </View>

                {onSkipSecondsChange ? (
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Skip Interval Seconds</Text>
                    <View style={styles.skipStepsRow}>
                      <StepperControl
                        label="Rewind"
                        value={skipBackwardSeconds}
                        accentColor={accentColor}
                        onDecrease={() =>
                          onSkipSecondsChange(skipForwardSeconds, Math.max(5, skipBackwardSeconds - 5))
                        }
                        onIncrease={() =>
                          onSkipSecondsChange(skipForwardSeconds, Math.min(60, skipBackwardSeconds + 5))
                        }
                      />
                      <StepperControl
                        label="Forward"
                        value={skipForwardSeconds}
                        accentColor={accentColor}
                        onDecrease={() =>
                          onSkipSecondsChange(Math.max(5, skipForwardSeconds - 5), skipBackwardSeconds)
                        }
                        onIncrease={() =>
                          onSkipSecondsChange(Math.min(60, skipForwardSeconds + 5), skipBackwardSeconds)
                        }
                      />
                    </View>
                  </View>
                ) : null}

                {onContentFitChange ? (
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Screen Aspect Ratio</Text>
                    <View style={styles.segmentedRow}>
                      {(['none', 'cover', 'stretch', 'contain'] as const).map((fit) => {
                        const active = contentFit === fit;
                        return (
                          <TVFocusable
                            key={fit}
                            accessibilityLabel={`${fit} screen fit`}
                            onPress={() => onContentFitChange(fit)}
                            borderRadius={radii.md}
                            style={[
                              styles.segmentBtn,
                              {
                                backgroundColor: active ? accentColor : '#202020',
                                borderColor: active ? accentColor : '#2C2C2C',
                              },
                            ]}>
                            <MaterialCommunityIcons
                              name="aspect-ratio"
                              size={17}
                              color={active ? '#0B0B12' : '#AAAAAA'}
                            />
                            <Text
                              style={[
                                styles.segmentText,
                                { color: active ? '#0B0B12' : '#CCCCCC', fontWeight: active ? '800' : '600' },
                              ]}>
                              {fit === 'none' ? 'Fit' : fit === 'cover' ? 'Cover' : fit === 'stretch' ? 'Stretch' : 'Contain'}
                            </Text>
                          </TVFocusable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

          {tab === 'video' ? (
              <View style={styles.sourceTwoColContainer}>
                <View style={styles.sourceColumn}>
                  <Text style={styles.sourceColTitle}>Server</Text>
                  <ScrollView
                    style={styles.sourceColScroll}
                    contentContainerStyle={styles.sourceColContent}
                    showsVerticalScrollIndicator={false}>
                    {onSelectStream && streams.length > 0 ? (
                      streams.map((stream, idx) => {
                        const active = selectedStreamIndex === idx;
                        const title = stream.server || `Server ${idx + 1}`;
                        const detail = [stream.quality ? `${stream.quality}p` : null, stream.type?.toUpperCase()]
                          .filter(Boolean)
                          .join(' · ');
                        return (
                          <PlayerMenuRow
                            key={`stream_${idx}_${stream.link.slice(0, 20)}`}
                            title={title}
                            detail={detail || undefined}
                            icon="dns"
                            selected={active}
                            accentColor={accentColor}
                            onPress={() => handleSelectStream(idx)}
                          />
                        );
                      })
                    ) : (
                      <Text style={styles.emptyText}>
                        {streams.length === 0 ? 'Direct source active' : 'No alternate servers'}
                      </Text>
                    )}
                  </ScrollView>
                </View>

                <View style={styles.sourceDivider} />

                <View style={styles.sourceColumn}>
                  <Text style={styles.sourceColTitle}>Quality</Text>
                  <ScrollView
                    style={styles.sourceColScroll}
                    contentContainerStyle={styles.sourceColContent}
                    showsVerticalScrollIndicator={false}>
                    {videoTracks.length > 1 ? (
                      <PlayerMenuRow
                        title="Auto"
                        detail="Adaptive bitrate"
                        icon="tune"
                        selected={player.maxResolution === null}
                        accentColor={accentColor}
                        onPress={() => handleSelectVideo(null)}
                      />
                    ) : null}
                    {videoTracks.map((track, idx) => {
                      const active =
                        player.maxResolution?.width === track.size.width &&
                        player.maxResolution?.height === track.size.height;
                      const h = track.size.height;
                      return (
                        <PlayerMenuRow
                          key={track.id ?? idx}
                          title={h ? `${h}p` : track.size.width ? `${track.size.width}p` : `Track ${idx + 1}`}
                          detail={formatTrackDetail(track)}
                          icon={getQualityIconName(h)}
                          selected={active}
                          accentColor={accentColor}
                          onPress={() => handleSelectVideo(track)}
                        />
                      );
                    })}
                    {videoTracks.length === 0 ? (
                      <Text style={styles.emptyText}>Single quality stream</Text>
                    ) : null}
                  </ScrollView>
                </View>
              </View>
            ) : null}

            {tab === 'audio' ? (
              <View style={styles.sectionStack}>
                <View style={styles.centerHeader}>
                  <Text style={styles.subtitleTitle}>Audio</Text>
                  {onAudioDelayChange ? (
                    <PlayerDelayControl
                      title="Audio offset"
                      laterLabel="Audio plays later than video"
                      earlierLabel="Audio plays ahead of video"
                      icon="av-timer"
                      delayMs={audioDelayMs}
                      accentColor={accentColor}
                      onChange={onAudioDelayChange}
                    />
                  ) : null}
                </View>

                {audioTracks.length === 0 ? (
                  <Text style={styles.emptyText}>Single embedded audio track or default audio.</Text>
                ) : (
                  audioTracks.map((track, idx) => {
                    // Compare by identity (same track object from the same
                    // audioTracks array). Comparing by id/label was unreliable:
                    // RNV can report the same native index/title for several
                    // tracks, so `id === id` matched every row and drew a tick
                    // next to all of them. Falls back to first row only when no
                    // track is active yet (Vega highlights nothing selected as
                    // the default first track).
                    const activeTrack = player.audioTrack;
                    const active =
                      activeTrack != null
                        ? activeTrack === track
                        : idx === 0;
                    const rawMime = (track.mimeType ?? '').trim();
                    const rawName = (track.name ?? '').trim();
                    const detailParts: string[] = [];
                    if (rawMime) detailParts.push(rawMime);
                    if (rawName) detailParts.push(rawName);
                    return (
                      <PlayerMenuRow
                        key={track.id ?? idx}
                        title={languageLabel(track.language, track.label || `Audio Track ${idx + 1}`)}
                        detail={detailParts.length > 0 ? detailParts.join(' · ') : undefined}
                        icon="multitrack-audio"
                        iconSet="material"
                        selected={active}
                        accentColor={accentColor}
                        onPress={() => handleSelectAudio(track)}
                      />
                    );
                  })
                )}
              </View>
            ) : null}

            {tab === 'subtitles' ? (
              <View style={styles.sectionStack}>
                <View style={styles.subtitleHeader}>
                  <Text style={styles.subtitleTitle}>Subtitles</Text>

                  {onSubtitleDelayChange ? (
                    <PlayerDelayControl
                      title="Subtitle delay"
                      icon="closed-caption"
                      laterLabel="Text shows later"
                      earlierLabel="Text shows earlier"
                      delayMs={subtitleDelayMs}
                      accentColor={accentColor}
                      onChange={onSubtitleDelayChange}
                    />
                  ) : null}
                </View>

                <PlayerMenuRow
                  title="Disabled"
                  icon="subtitles-off"
                  iconSet="material"
                  selected={!selectedSubtitleTrack && !activeExternalSubtitleId}
                  accentColor={accentColor}
                  onPress={() => handleSelectSubtitle(null)}
                />

                {externalSubtitles.map((sub) => (
                  <PlayerMenuRow
                    key={sub.id}
                    title={sub.title}
                    detail={`External · ${sub.cues.length} cues · ${formatTime(sub.cues[sub.cues.length - 1]?.end ?? 0)}`}
                    icon="file-document-outline"
                    selected={activeExternalSubtitleId === sub.id}
                    accentColor={accentColor}
                    onPress={() => {
                      player.subtitleTrack = null;
                      onSelectExternalSubtitle?.(sub);
                      onClose();
                    }}
                  />
                ))}

                {subtitleTracks.map((track, idx) => {
                  const active =
                    !activeExternalSubtitleId &&
                    !!selectedSubtitleTrack &&
                    (selectedSubtitleTrack.id === track.id ||
                      selectedSubtitleTrack.label === track.label);
                  const languageName = languageLabel(
                    track.language,
                    track.label || `Subtitle ${idx + 1}`,
                  );
                  const rawMime = (track.mimeType ?? '').trim();
                  const detailParts: string[] = [];
                  if (rawMime) detailParts.push(rawMime);
                  detailParts.push(`Track ${idx + 1}`);
                  if (track.isDefault) detailParts.push('Default');
                  return (
                    <PlayerMenuRow
                      key={track.id ?? idx}
                      title={languageName}
                      detail={detailParts.length > 0 ? detailParts.join(' · ') : undefined}
                      icon="subtitles-outline"
                      selected={active}
                      accentColor={accentColor}
                      onPress={() => handleSelectSubtitle(track)}
                    />
                  );
                })}

                {onPickExternalSubtitleFile ? (
                  <PlayerMenuRow
                    title="Add external file"
                    icon="add"
                    iconSet="material"
                    accentColor={accentColor}
                    onPress={onPickExternalSubtitleFile}
                  />
                ) : null}

                {onAddExternalSubtitle ? (
                  <View style={styles.sectionStack}>
                    <SearchSubtitles
                      searchQuery={searchQuery}
                      setSearchQuery={setSearchQuery}
                      onAddSubtitle={(track: { title: string; language: string | undefined; uri: string }) => {
                        onAddExternalSubtitle({
                          title: track.title,
                          language: track.language,
                          uri: track.uri,
                        });
                      }}
                      renderTrigger={(open: () => void) => (
                        <PlayerMenuRow
                          title="Search subtitles online"
                          detail="Find a subtitle from OpenSubtitles"
                          icon="search"
                          iconSet="material"
                          selected={false}
                          accentColor={accentColor}
                          onPress={open}
                        />
                      )}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            {tab === 'layout' ? (
              <View style={styles.sectionStack}>
                <View style={styles.infoBox}>
                  <Ionicons name="information-circle-outline" size={18} color={accentColor} />
                  <Text style={styles.infoText}>
                    Customize which buttons appear in the top bar, bottom bar, or More menu.
                  </Text>
                  {onControlLayoutChange ? (
                    <Pressable
                      onPress={() => onControlLayoutChange(normalizePlayerControlLayout(undefined))}
                      style={styles.resetLayoutBtn}>
                      <Text style={styles.resetLayoutText}>Reset Default</Text>
                    </Pressable>
                  ) : null}
                </View>

                {(['top', 'bottom', 'more'] as const).map((bar) => (
                  <View key={bar} style={styles.card}>
                    <Text style={styles.cardTitle}>
                      {bar === 'top' ? 'Top Bar' : bar === 'bottom' ? 'Bottom Control Bar' : 'More Menu'}
                    </Text>
                    {effectiveLayout[bar].map((id, idx) => {
                      const meta = PLAYER_CONTROL_META[id];
                      return (
                        <View key={id} style={styles.layoutRow}>
                          <View style={styles.layoutIcon}>
                            <MaterialCommunityIcons name={meta.icon} size={19} color={accentColor} />
                          </View>
                          <View style={styles.layoutMeta}>
                            <Text style={styles.layoutTitle}>{meta.title}</Text>
                            <Text numberOfLines={1} style={styles.layoutDesc}>{meta.shortLabel}</Text>
                          </View>
                          {onControlLayoutChange && id !== 'settings' ? (
                            <View style={styles.layoutArrows}>
                              <Pressable
                                accessibilityLabel={`Move ${meta.title} up`}
                                disabled={idx === 0}
                                onPress={() => handleMoveControl(id, 'up')}
                                style={[styles.arrowBtn, idx === 0 && styles.arrowBtnDisabled]}>
                                <Ionicons name="chevron-up" size={18} color={idx === 0 ? '#555' : '#FFF'} />
                              </Pressable>
                              <Pressable
                                accessibilityLabel={`Move ${meta.title} down`}
                                disabled={idx === effectiveLayout[bar].length - 1}
                                onPress={() => handleMoveControl(id, 'down')}
                                style={[
                                  styles.arrowBtn,
                                  idx === effectiveLayout[bar].length - 1 && styles.arrowBtnDisabled,
                                ]}>
                                <Ionicons name="chevron-down" size={18} color={idx === effectiveLayout[bar].length - 1 ? '#555' : '#FFF'} />
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            ) : null}

            {tab === 'speed' ? (
              <View style={styles.sectionStack}>
                {onPlaybackRateChange ? (
                  <PlayerSpeedControl
                    value={playbackRate}
                    accentColor={accentColor}
                    onChange={onPlaybackRateChange}
                  />
                ) : null}
              </View>
            ) : null}

            {tab === 'sleep' ? (
              <View style={styles.sectionStack}>
                {sleepTimer && onSleepTimerSelect && onSleepTimerAdjust ? (
                  <PlayerSleepControl
                    timer={sleepTimer}
                    minutesLeft={sleepMinutesLeft ?? null}
                    accentColor={accentColor}
                    onSelect={onSleepTimerSelect}
                    onAdjust={onSleepTimerAdjust}
                  />
                ) : null}
              </View>
            ) : null}

            {tab === 'episodes' ? (
              <View style={styles.sectionStack}>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Episodes</Text>
                  <Text style={styles.emptyText}>
                    {activeEpisodes.length === 0 ? 'No episodes available' : `${activeEpisodes.length} episodes`}
                  </Text>
                </View>
              </View>
            ) : null}

            </ScrollView>
          ) : null}
        </Animated.View>
      </>
    );

    if (isTV) {
      return (
        <Modal
          visible={visible}
          transparent
          animationType="fade"
          onRequestClose={onClose}
          statusBarTranslucent>
          {content}
        </Modal>
      );
    }

    return (
      <Animated.View
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(180)}
        style={styles.overlay}>
        {content}
      </Animated.View>
    );
  },
);

const ToggleRow = memo(
  function ToggleRow({
    label,
    detail,
    value,
    accentColor,
    onToggle,
  }: {
    label: string;
    detail?: string;
    value: boolean;
    accentColor: string;
    onToggle: () => void;
  }) {
    return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={onToggle}
      style={styles.toggleRow}>
      <View style={styles.toggleTextCol}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {detail ? <Text style={styles.toggleDetail}>{detail}</Text> : null}
      </View>
      <View
        style={[
          styles.toggleTrack,
          {
            backgroundColor: value ? accentColor : '#333333',
            borderColor: value ? accentColor : '#444444',
          },
        ]}>
        <View
          style={[
            styles.toggleThumb,
            {
              backgroundColor: value ? '#0B0B12' : '#888888',
              alignSelf: value ? 'flex-end' : 'flex-start',
            },
          ]}
        />
      </View>
    </Pressable>
  );
});

const StepperControl = memo(
  function StepperControl({
    label,
    value,
    accentColor,
    onDecrease,
    onIncrease,
  }: {
    label: string;
    value: number;
    accentColor: string;
    onDecrease: () => void;
    onIncrease: () => void;
  }) {
    return (
    <View style={styles.stepperCol}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperRow}>
        <Pressable
          accessibilityLabel={`Decrease ${label.toLowerCase()} seconds`}
          onPress={onDecrease}
          style={styles.stepperBtn}>
          <Ionicons name="remove" size={18} color="#FFF" />
        </Pressable>
        <Text style={[styles.stepperValue, { color: accentColor }]}>
          {`${value}s`}
        </Text>
        <Pressable
          accessibilityLabel={`Increase ${label.toLowerCase()} seconds`}
          onPress={onIncrease}
          style={styles.stepperBtn}>
          <Ionicons name="add" size={18} color="#FFF" />
        </Pressable>
      </View>
    </View>
    );
  }
);

const absoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

const styles = StyleSheet.create({
  overlay: {
    ...absoluteFill,
    zIndex: 60,
  },
  backdrop: {
    ...absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    maxHeight: '95%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: 'rgba(13,13,13,0.96)',
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 0,
  },
  sheetVideoTab: {
    height: 330,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headerTitleCol: {
    flex: 1,
  },
  tabsScroll: {
    flexGrow: 0,
  },
  tabsRow: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: 8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 2,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  tabLabel: {
    fontSize: 13,
  },
  contentContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 0,
    flexGrow: 1,
  },
  contentScrollVideo: {
    flex: 1,
  },
  contentContainerVideo: {},
  contentScroll: {
    flex: 1,
  },
  sectionStack: {
    gap: 6,
  },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#282828',
    padding: 12,
    gap: 6,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  togglesCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#282828',
    overflow: 'hidden',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  toggleTextCol: {
    flex: 1,
    marginRight: 12,
  },
  toggleLabel: {
    color: '#EEEEEE',
    fontSize: 13,
    fontWeight: '600',
  },
  toggleDetail: {
    color: '#888888',
    fontSize: 11,
    marginTop: 2,
  },
  toggleTrack: {
    width: 38,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
    padding: 2,
  },
  toggleThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  skipStepsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  stepperCol: {
    flex: 1,
    gap: 6,
  },
  stepperLabel: {
    color: '#AAAAAA',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#141414',
    borderRadius: radii.md,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#282828',
  },
  stepperValue: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  segmentText: {
    fontSize: 12,
  },
  emptyText: {
    color: '#888888',
    fontSize: 12,
    paddingVertical: 8,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subtitleHeader: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 0,
    gap: 8,
  },
  subtitleTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  centerHeader: {
    alignItems: 'center',
    marginBottom: 0,
    width: '100%',
    gap: 8,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  smallActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: '#1C1C1C',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  infoText: {
    flex: 1,
    color: '#BBBBBB',
    fontSize: 11,
  },
  resetLayoutBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: '#282828',
  },
  resetLayoutText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  layoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  layoutIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#252525',
  },
  layoutMeta: {
    flex: 1,
  },
  layoutTitle: {
    color: '#EEEEEE',
    fontSize: 13,
    fontWeight: '600',
  },
  layoutDesc: {
    color: '#888888',
    fontSize: 11,
  },
  layoutArrows: {
    flexDirection: 'row',
    gap: 6,
  },
  arrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2A2A2A',
  },
  arrowBtnDisabled: {
    opacity: 0.35,
  },
  sourceTwoColContainer: {
    flex: 1,
    minHeight: 280,
    flexDirection: 'row',
    paddingHorizontal: 4,
  },
  sourceColumn: {
    flex: 1,
  },
  sourceColTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  sourceColScroll: {
    flex: 1,
  },
  sourceColContent: {
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  sourceDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 4,
  },
});