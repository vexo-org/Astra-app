import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import React, {useCallback, useMemo, useState} from 'react';
import {FlatList, Image, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../../context/AppContext';
import {AppScreen} from '../../components/common/AppScreen';
import {AppHeader} from '../../components/common/AppHeader';
import {SettingRow} from '../../components/SettingRow';
import {SettingsGroup} from '../../components/SettingsGroup';
import {TVFocusable} from '../../components/tv';
import {M3_TYPE, radii, spacing} from '../../theme';
import type {SettingsStackParamList} from '../../lib/navigation/navigationRef';
import {
  clearWatchHistory,
  getWatchHistory,
  isNsfwWatchHistoryEnabled,
  isWatchHistoryEnabled,
  removeWatchHistoryItems,
  setNsfwWatchHistoryEnabled,
  setWatchHistoryEnabled,
  visitKey,
  type Visit,
} from '../../lib/player/watchHistory';

type NavigationProp = NativeStackNavigationProp<SettingsStackParamList>;

function formatDateHeader(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export default function WatchHistoryScreen() {
  const {colors, accent} = useTheme();
  const navigation = useNavigation<NavigationProp>();

  const [enabled, setEnabled] = useState(isWatchHistoryEnabled);
  const [nsfwEnabled, setNsfwEnabled] = useState(isNsfwWatchHistoryEnabled);
  const [log, setLog] = useState<Visit[]>(getWatchHistory);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const refresh = useCallback(() => {
    setEnabled(isWatchHistoryEnabled());
    setNsfwEnabled(isNsfwWatchHistoryEnabled());
    setLog(getWatchHistory());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const visible = useMemo(
    () => log.filter(entry => !entry.adult || nsfwEnabled),
    [log, nsfwEnabled],
  );

  const allSelected =
    visible.length > 0 && visible.every(entry => selectedKeys.has(visitKey(entry)));

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedKeys(new Set());
  };

  const toggleSelect = (key: string) => {
    setSelectedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(visible.map(visitKey)));
    }
  };

  const confirmDeleteSelected = () => {
    if (selectedKeys.size === 0) return;
    removeWatchHistoryItems(selectedKeys);
    setLog(getWatchHistory());
    exitSelection();
  };

  const confirmClearAll = () => {
    if (log.length === 0) return;
    clearWatchHistory();
    setLog([]);
    exitSelection();
  };

  const openItem = (item: Visit) => {
    if (!item.link) return;
    (navigation as any).navigate('TabStack', {
      screen: 'HomeStack',
      params: {
        screen: 'Info',
        params: {link: item.link, provider: item.provider, poster: item.poster, title: item.title},
      },
    });
  };

  const renderHeader = () => (
    <View style={{marginBottom: 12}}>
      <AppHeader
        title="Watch history"
        subtitle={`${visible.length} ${visible.length === 1 ? 'title' : 'titles'}`}
        showBack
        right={
          !selectionMode && log.length > 0 ? (
            <View style={{flexDirection: 'row', gap: 8}}>
              {visible.length > 0 ? (
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel="Select history items"
                  onPress={() => setSelectionMode(true)}
                  borderRadius={radii.pill}
                  focusBorderColor={accent.color}
                  style={[styles.iconBtn, {backgroundColor: colors.surfaceContainerHigh}]}>
                  <MaterialCommunityIcons
                    name="checkbox-multiple-marked-outline"
                    size={20}
                    color={accent.color}
                  />
                </TVFocusable>
              ) : null}
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Clear all watch history"
                onPress={confirmClearAll}
                borderRadius={radii.pill}
                focusBorderColor={accent.color}
                style={[styles.iconBtn, {backgroundColor: colors.surfaceContainerHigh}]}>
                <MaterialCommunityIcons name="delete-sweep-outline" size={20} color={colors.danger} />
              </TVFocusable>
            </View>
          ) : null
        }
      />

      <SettingsGroup title="History settings">
        <SettingRow
          title="Record watch history"
          description="Save watched titles and last watched episode on this device."
          icon="time-outline"
          value={enabled}
          onValueChange={next => {
            setWatchHistoryEnabled(next);
            setEnabled(next);
            if (!next) setLog([]);
          }}
          divider
        />
        <SettingRow
          title="Record NSFW history"
          description="Allow recording NSFW titles and titles from 18+ providers"
          icon="eye-outline"
          value={nsfwEnabled}
          onValueChange={next => {
            setNsfwWatchHistoryEnabled(next);
            setNsfwEnabled(next);
          }}
          divider={false}
        />
      </SettingsGroup>
    </View>
  );

  return (
    <AppScreen scroll={false}>
      <FlatList
        data={visible}
        keyExtractor={visitKey}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: spacing.xxl}}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={{alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.sm}}>
            <MaterialCommunityIcons name="history" size={40} color={colors.textFaint} />
            <Text style={[M3_TYPE.titleMedium, {color: colors.text}]}>No watch history</Text>
            <Text
              style={[
                M3_TYPE.bodySmall,
                {color: colors.textMuted, textAlign: 'center', paddingHorizontal: spacing.xl},
              ]}>
              {enabled
                ? 'Titles you watch will appear here with their last watched episode.'
                : 'Turn on Record watch history above to save what you watch.'}
            </Text>
          </View>
        }
        renderItem={({item, index}) => {
          const key = visitKey(item);
          const selected = selectedKeys.has(key);
          const date = new Date(item.at);
          const isFirstOfDay =
            index === 0 ||
            date.toDateString() !== new Date(visible[index - 1].at).toDateString();
          const episodeLabel = item.episode && item.episode !== item.title ? item.episode : undefined;
          const timeLabel = date.toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <View>
              {isFirstOfDay ? (
                <Text
                  style={[
                    M3_TYPE.labelMediumEmphasized,
                    {
                      color: accent.color,
                      marginTop: index === 0 ? 4 : spacing.lg,
                      marginBottom: spacing.sm,
                    },
                  ]}>
                  {formatDateHeader(item.at)}
                </Text>
              ) : null}
              <View style={{flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm}}>
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel={
                    selectionMode ? `${selected ? 'Deselect' : 'Select'} ${item.title}` : item.title
                  }
                  accessibilityState={selectionMode ? {selected} : undefined}
                  onPress={() => {
                    if (selectionMode) {
                      toggleSelect(key);
                      return;
                    }
                    openItem(item);
                  }}
                  onLongPress={() => {
                    if (!selectionMode) {
                      setSelectionMode(true);
                      setSelectedKeys(new Set([key]));
                    }
                  }}
                  borderRadius={radii.md}
                  focusScale={1.02}
                  focusBorderColor={accent.color}
                  style={[
                    styles.row,
                    {
                      backgroundColor: selected ? colors.primaryContainer : colors.surfaceContainerLow,
                    },
                  ]}>
                  {selectionMode ? (
                    <MaterialCommunityIcons
                      name={selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                      size={22}
                      color={selected ? accent.color : colors.textMuted}
                    />
                  ) : null}
                  <View
                    style={{
                      width: 52,
                      height: 76,
                      borderRadius: radii.sm,
                      overflow: 'hidden',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.surfaceContainerHigh,
                    }}>
                    {item.poster ? (
                      <Image source={{uri: item.poster}} style={{width: 52, height: 76}} resizeMode="cover" />
                    ) : (
                      <MaterialCommunityIcons name="movie-outline" size={22} color={colors.textMuted} />
                    )}
                  </View>
                  <View style={{flex: 1, gap: spacing.xs}}>
                    <Text
                      style={[M3_TYPE.titleSmall, {color: selected ? colors.onPrimaryContainer : colors.text}]}
                      numberOfLines={2}>
                      {item.title}
                    </Text>
                    {episodeLabel ? (
                      <Text
                        style={[M3_TYPE.bodySmall, {color: selected ? colors.onPrimaryContainer : colors.textMuted}]}
                        numberOfLines={1}>
                        {episodeLabel}
                      </Text>
                    ) : null}
                    <Text
                      style={[M3_TYPE.labelSmall, {color: selected ? colors.onPrimaryContainer : colors.textMuted}]}>
                      {timeLabel}
                    </Text>
                  </View>
                </TVFocusable>
                {!selectionMode ? (
                  <TVFocusable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.title} from history`}
                    onPress={() => {
                      removeWatchHistoryItems(new Set([key]));
                      setLog(getWatchHistory());
                    }}
                    borderRadius={radii.lg}
                    focusScale={1.08}
                    focusBorderColor={accent.color}
                    style={styles.removeBtn}>
                    <MaterialCommunityIcons name="close" size={18} color={colors.textMuted} />
                  </TVFocusable>
                ) : null}
              </View>
            </View>
          );
        }}
      />
      {selectionMode ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
            padding: spacing.md,
            backgroundColor: colors.surfaceContainerHigh,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}>
          <TVFocusable
            accessibilityRole="button"
            accessibilityLabel="Exit selection"
            onPress={exitSelection}
            borderRadius={radii.pill}
            focusBorderColor={accent.color}
            style={styles.toolBtn}>
            <MaterialCommunityIcons name="close" size={22} color={colors.text} />
          </TVFocusable>
          <Text style={[M3_TYPE.titleSmall, {color: colors.text}]}>{selectedKeys.size} selected</Text>
          <View style={{flexDirection: 'row', gap: spacing.sm}}>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel={allSelected ? 'Deselect all' : 'Select all'}
              onPress={toggleSelectAll}
              borderRadius={radii.pill}
              focusBorderColor={accent.color}
              style={styles.toolBtn}>
              <MaterialIcons name="select-all" size={22} color={allSelected ? accent.color : colors.text} />
            </TVFocusable>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Delete selected"
              disabled={selectedKeys.size === 0}
              onPress={confirmDeleteSelected}
              borderRadius={radii.pill}
              focusBorderColor={accent.color}
              style={[
                styles.toolBtn,
                {
                  backgroundColor: selectedKeys.size > 0 ? colors.errorContainer : colors.surfaceContainerHigh,
                  opacity: selectedKeys.size > 0 ? 1 : 0.45,
                },
              ]}>
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={20}
                color={selectedKeys.size > 0 ? colors.onErrorContainer : colors.textMuted}
              />
            </TVFocusable>
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
