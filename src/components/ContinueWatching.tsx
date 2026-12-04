import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '../lib/navigation/navigationRef';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TVFocusable } from './tv';
import { useApp, useTheme } from '../context/AppContext';
import PostCard from './provider/PostCard';
import { radii, spacing } from '../theme';

interface ContinueWatchingItem {
  id: string;
  link: string;
  infoUrl?: string;
  title: string;
  subtitle?: string;
  image: string;
  poster?: string;
  provider?: string;
  type?: string;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: number;
}

interface ContinueWatchingProps {
  items: ContinueWatchingItem[];
}

export function ContinueWatching({ items }: ContinueWatchingProps) {
  const { colors, accent } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const { clearProgress, removeContinueWatching } = useApp();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const isSelectionMode = selectedIds.size > 0;

  const filteredItems = useMemo(() => {
    return items.filter(
      (item) =>
        item.positionSeconds > 3 &&
        item.durationSeconds > 0 &&
        item.positionSeconds / item.durationSeconds < 0.85,
    );
  }, [items]);

  const sorted = [...filteredItems].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 10);

  const openItem = useCallback((item: ContinueWatchingItem) => {
    if (item.provider && item.provider !== 'local') {
      navigation.navigate('Info', {
        link: item.infoUrl || item.link,
        provider: item.provider,
        title: item.title,
        poster: item.poster || item.image || '',
      });
    } else {
      (navigation as any).navigate('Player', { id: item.link });
    }
  }, [navigation]);

  const handlePress = useCallback((item: ContinueWatchingItem) => {
    if (isSelectionMode) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
        return next;
      });
    } else {
      openItem(item);
    }
  }, [isSelectionMode, openItem]);

  const handleLongPress = useCallback((item: ContinueWatchingItem) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  }, []);

  const handleDelete = useCallback(() => {
    if (selectedIds.size === 0) return;
    sorted.forEach((item) => {
      if (!selectedIds.has(item.id)) return;
      if (item.provider && item.provider !== 'local') {
        removeContinueWatching(item.id);
      } else {
        // Local video (e.g. opened from another app via "Open with"): it can
        // live in data.progress (library item) and/or in the Continue Watching
        // store (opened in provider mode with provider 'local'). Clear both so
        // it is removed regardless of how it was played (Vega: clearPlayback).
        clearProgress(item.id);
        removeContinueWatching(item.id);
      }
    });
    setSelectedIds(new Set());
  }, [selectedIds, sorted, removeContinueWatching, clearProgress]);

  if (filteredItems.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: '#F2F2F2' }]}>Continue watching</Text>
        {isSelectionMode ? (
          <View style={styles.actionGroup}>
            <TouchableOpacity
              onPress={() => setSelectedIds(new Set())}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.closeButton}>
              <Ionicons name="close-outline" size={20} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                if (selectedIds.size === sorted.length) {
                  setSelectedIds(new Set());
                } else {
                  setSelectedIds(new Set(sorted.map((i) => i.id)));
                }
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.selectButton}>
              <Ionicons
                name={selectedIds.size === sorted.length ? 'checkmark-circle-outline' : 'checkmark-outline'}
                size={20}
                color={selectedIds.size === sorted.length ? accent.color : colors.textMuted}
              />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={handleDelete}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[
                styles.deleteButton,
                selectedIds.size === 0 && styles.deleteButtonDisabled,
              ]}>
              <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={sorted}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => {
          const selected = selectedIds.has(item.id);
          const progress =
            item.durationSeconds > 0
              ? Math.min(100, Math.max(0, (item.positionSeconds / item.durationSeconds) * 100))
              : 0;
          return (
            <TVFocusable
              onPress={() => handlePress(item)}
              onLongPress={() => handleLongPress(item)}
              borderRadius={12}
              focusBorderColor={accent.color}
              style={styles.cardContainer}>
              <PostCard
                post={item}
                providerValue={item.provider || ''}
                width={124}
                aspectRatio={2 / 3}
                subtitle={item.subtitle}
                selected={selected}
                interactive={false}
              />
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: accent.color, width: `${progress}%` },
                  ]}
                />
              </View>
            </TVFocusable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
    marginTop: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: {
    fontFamily: 'Inter_500Medium',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '500',
    letterSpacing: 0,
  },
  actionGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  closeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  selectButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 83, 80, 0.15)',
    borderRadius: 10,
    width: 32,
    height: 32,
  },
  deleteButtonDisabled: {
    opacity: 0.5,
  },
  listContent: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  separator: {
    width: 14,
  },
  cardContainer: {
    width: 124,
  },
  progressTrack: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    height: 3,
    marginTop: 6,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: 3,
    borderRadius: 2,
  },
});
