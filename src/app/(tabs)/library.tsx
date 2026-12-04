import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { WatchListStackParamList } from '../../lib/navigation/navigationRef';
import { useMemo, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { MediaCard } from '../../components/common/MediaCard';
import { CollectionDialog } from '../../components/CollectionDialog';
import { TVFocusable } from '../../components/tv';
import type { Collection, MediaKind } from '../../types';
import { radii, spacing } from '../../theme';

type Filter = 'all' | MediaKind | string;

export default function LibraryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<WatchListStackParamList>>();
  const { colors, accent } = useTheme();
  const {
    data,
    removeMedia,
    createCollection,
    updateCollection,
    deleteCollection,
    removeFromCollection,
  } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editor, setEditor] = useState<{ visible: boolean; collection?: Collection }>({ visible: false });
  const { width } = useWindowDimensions();

  const activeCollection = useMemo(
    () => data.collections.find((entry) => entry.id === filter),
    [data.collections, filter],
  );

  const items = useMemo(() => {
    const sorted = [...data.media].sort((a, b) => b.updatedAt - a.updatedAt);
    if (filter === 'all') return sorted;
    if (filter === 'watchlist') {
      const saved = new Set(data.watchlist);
      return sorted.filter((item) => saved.has(item.id));
    }
    if (filter === 'movie' || filter === 'series' || filter === 'video') {
      return sorted.filter((item) => item.kind === filter);
    }
    return sorted.filter((item) => item.collectionIds?.includes(filter));
  }, [data.media, data.watchlist, filter]);

  const chips = useMemo(
    () => [
      { key: 'all' as Filter, label: 'All', count: data.media.length, icon: 'list-outline' as const, color: undefined as string | undefined },
      { key: 'watchlist' as Filter, label: 'Watchlist', count: data.watchlist.length, icon: 'bookmark-outline' as const, color: undefined as string | undefined },
      ...data.collections.map((collection) => ({
        key: collection.id as Filter,
        label: collection.name,
        count: data.media.filter((item) => item.collectionIds?.includes(collection.id)).length,
        icon: (collection.icon ?? 'folder-outline') as keyof typeof Ionicons.glyphMap,
        color: collection.color,
      })),
    ],
    [data.collections, data.media],
  );

  const itemSpacing = 10;
  const containerPadding = 12;
  const availableWidth = width - containerPadding * 2;
  const numColumns = Math.max(1, Math.floor((availableWidth + itemSpacing) / (100 + itemSpacing)));
  const itemWidth = (availableWidth - itemSpacing * (numColumns - 1)) / numColumns;

  const toggleSelected = (id: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const selectAll = () => {
    setSelectedIds((previous) =>
      previous.size === items.length ? new Set() : new Set(items.map((item) => item.id)),
    );
  };

  const invertSelection = () => {
    setSelectedIds((previous) => {
      const next = new Set<string>();
      for (const item of items) {
        if (!previous.has(item.id)) next.add(item.id);
      }
      return next;
    });
  };

  const isAllSelected = items.length > 0 && selectedIds.size === items.length;

  const confirmDelete = () => {
    const count = selectedIds.size;
    if (count === 0) return;
    const title = activeCollection ? `Remove from ${activeCollection.name}?` : 'Remove from Library?';
    const message = activeCollection
      ? `Remove ${count} title${count === 1 ? '' : 's'} from ${activeCollection.name}? Titles in other categories stay in your library.`
      : `Remove ${count} title${count === 1 ? '' : 's'} from your library and all categories?`;
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: activeCollection ? 'Remove' : 'Delete',
        style: 'destructive',
        onPress: () => {
          for (const id of selectedIds) {
            if (activeCollection) removeFromCollection(id, activeCollection.id);
            else removeMedia(id);
          }
          exitSelection();
        },
      },
    ]);
  };

  const openNewCollection = () => setEditor({ visible: true });
  const openEditCollection = (collection: Collection) => setEditor({ visible: true, collection });

  return (
    <AppScreen scroll={false} contentStyle={{ paddingHorizontal: 0 }}>
      <View style={styles.container}>
        {selectionMode ? (
          <View style={[styles.selectionToolbar, { backgroundColor: colors.surfaceContainerHigh, borderBottomColor: colors.border }]}>
            <View style={styles.row}>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Exit selection" onPress={exitSelection} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="close" size={26} color={colors.text} />
              </TVFocusable>
              <Text style={[styles.selectionTitle, { color: colors.text }]}>{selectedIds.size} selected</Text>
            </View>
            <View style={styles.row}>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Invert selection" onPress={invertSelection} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="swap-horizontal-outline" size={24} color={colors.textMuted} />
              </TVFocusable>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Select all" onPress={selectAll} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="checkbox-outline" size={24} color={isAllSelected ? accent.color : colors.text} />
              </TVFocusable>
            </View>
          </View>
        ) : (
          <View style={styles.headerRow}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {activeCollection?.name ?? 'Library'}
            </Text>
            <View style={styles.row}>
              {activeCollection ? (
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${activeCollection.name}`}
                  onPress={() => openEditCollection(activeCollection)}
                  borderRadius={12}
                  style={[styles.headerIconBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                  <Ionicons name="create-outline" size={18} color={accent.color} />
                </TVFocusable>
              ) : null}
              {items.length > 0 ? (
                <TVFocusable
                  accessibilityRole="button"
                  accessibilityLabel="Select items"
                  onPress={() => setSelectionMode(true)}
                  borderRadius={12}
                  style={[styles.selectBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                  <Ionicons name="checkbox-outline" size={18} color={accent.color} />
                  <Text style={[styles.selectBtnText, { color: accent.color }]}>Select</Text>
                </TVFocusable>
              ) : null}
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Import local content"
                onPress={() => navigation.navigate('LocalContent')}
                borderRadius={12}
                style={[styles.headerIconBtn, { backgroundColor: accent.soft }]}>
                <Ionicons name="folder-open-outline" size={20} color={accent.color} />
              </TVFocusable>
            </View>
          </View>
        )}

        {!selectionMode && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chipsRow}>
            {chips.map((chip) => {
              const selected = filter === chip.key;
              const isCategory = chip.key !== 'all' && chip.key !== 'watchlist' && !['movie', 'series', 'video'].includes(chip.key);
              return (
                <TVFocusable
                  key={chip.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${chip.label}, ${chip.count} titles`}
                  onPress={() => {
                    setFilter(chip.key);
                    exitSelection();
                  }}
                  onLongPress={isCategory ? () => {
                    const collection = data.collections.find((entry) => entry.id === chip.key);
                    if (collection) openEditCollection(collection);
                  } : undefined}
                  borderRadius={16}
                  focusBorderColor={accent.color}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? `${accent.color}33` : colors.surfaceContainerHigh,
                      borderColor: selected ? accent.color : colors.border,
                    },
                  ]}>
                  <Ionicons
                    name={chip.icon}
                    size={17}
                    color={chip.color || accent.color}
                  />
                  <Text style={[styles.chipText, { color: selected ? accent.color : colors.text }]} numberOfLines={1}>
                    {chip.label}
                  </Text>
                  <Text style={[styles.chipCount, { color: selected ? accent.color : colors.textMuted, opacity: selected ? 0.8 : 1 }]}>
                    {chip.count}
                  </Text>
                </TVFocusable>
              );
            })}
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="New category"
              onPress={openNewCollection}
              borderRadius={16}
              focusBorderColor={accent.color}
              style={[styles.chip, styles.newChip, { borderColor: colors.border }]}>
              <Ionicons name="add" size={18} color={accent.color} />
              <Text style={[styles.chipText, { color: accent.color }]}>New</Text>
            </TVFocusable>
          </ScrollView>
        )}

        {items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name={activeCollection ? 'folder-open-outline' : 'bookmark-outline'} size={72} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {activeCollection ? `${activeCollection.name} is empty` : 'Your library is empty'}
            </Text>
            <Text style={[styles.emptyMsg, { color: colors.textMuted }]}>
              Use Save on a title to add it here.
            </Text>
          </View>
        ) : (
          <FlatList
            data={items}
            style={{ flex: 1 }}
            key={`library-${numColumns}-${filter}`}
            keyExtractor={(item) => item.id}
            numColumns={numColumns}
            columnWrapperStyle={numColumns > 1 ? { gap: itemSpacing, justifyContent: 'flex-start' } : undefined}
            contentContainerStyle={{ paddingHorizontal: containerPadding, paddingBottom: selectionMode ? 120 : 50 }}
            renderItem={({ item }) => (
              <View style={{ width: itemWidth }}>
                <MediaCard
                  item={item}
                  width={itemWidth}
                  aspectRatio={2 / 3}
                  selected={selectedIds.has(item.id)}
                  selectionMode={selectionMode}
                  showBadge={false}
                  onLongPress={() => {
                    setSelectionMode(true);
                    toggleSelected(item.id);
                  }}
                />
              </View>
            )}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {selectionMode ? (
        <View style={[styles.bottomBarWrap, { bottom: 24 }]}>
          <View style={[styles.bottomBar, { backgroundColor: colors.surfaceContainerHighest, borderColor: colors.border }]}>
            <View style={styles.row}>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Select all" onPress={selectAll} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="checkbox-outline" size={24} color={isAllSelected ? accent.color : colors.textMuted} />
              </TVFocusable>
              <TVFocusable accessibilityRole="button" accessibilityLabel="Invert selection" onPress={invertSelection} borderRadius={12} style={styles.iconBtn}>
                <Ionicons name="swap-horizontal-outline" size={24} color={colors.textMuted} />
              </TVFocusable>
              <Text style={[styles.bottomCount, { color: colors.textMuted }]}>{selectedIds.size} selected</Text>
            </View>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Remove selected items"
              disabled={selectedIds.size === 0}
              onPress={confirmDelete}
              borderRadius={12}
              focusBorderColor={colors.danger}
              style={[
                styles.removeBtn,
                {
                  backgroundColor: selectedIds.size > 0 ? colors.danger : colors.surfaceContainerHigh,
                  opacity: selectedIds.size === 0 ? 0.45 : 1,
                },
              ]}>
              <Ionicons name="trash-outline" size={20} color={selectedIds.size > 0 ? '#08080F' : colors.textMuted} />
              <Text style={[styles.removeText, { color: selectedIds.size > 0 ? '#08080F' : colors.textMuted }]}>Remove</Text>
            </TVFocusable>
          </View>
        </View>
      ) : null}

      <CollectionDialog
        visible={editor.visible}
        collection={editor.collection}
        onClose={() => setEditor({ visible: false })}
        onSave={(input) => {
          if (editor.collection) {
            updateCollection(editor.collection.id, input);
          } else {
            const id = createCollection(input);
            setFilter(id);
          }
        }}
        onDelete={
          editor.collection
            ? () => {
                deleteCollection(editor.collection!.id);
                setFilter('all');
              }
            : undefined
        }
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginTop: 8,
    marginBottom: 12,
  },
  headerTitle: { fontFamily: 'Inter_500Medium', fontSize: 32, lineHeight: 40, fontWeight: '500', letterSpacing: 0, flex: 1, marginRight: 12 },
  headerIconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  selectBtnText: { fontSize: 14, fontWeight: '600' },
  chipsScroll: { flexGrow: 0, marginBottom: 14 },
  chipsRow: { gap: 8, paddingHorizontal: 6, paddingVertical: 4 },
  chip: {
    height: 38,
    borderRadius: 18,
    borderWidth: 1,
    paddingLeft: 10,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  chipText: { fontSize: 14, fontWeight: '600', maxWidth: 160 },
  chipCount: { fontSize: 12, fontWeight: '500' },
  newChip: { borderStyle: 'dashed', borderWidth: 1.5, paddingHorizontal: 12, gap: 6 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 64, marginBottom: 48, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '600', marginTop: 16, textAlign: 'center' },
  emptyMsg: { fontSize: 14, marginTop: 8, textAlign: 'center' },
  selectionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  selectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  bottomBarWrap: { position: 'absolute', left: 16, right: 16 },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  bottomCount: { fontSize: 14, fontWeight: '500' },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  removeText: { fontSize: 14, fontWeight: '700' },
});
