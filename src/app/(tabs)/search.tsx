import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SearchStackParamList } from '../../lib/navigation/navigationRef';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { TVFocusable } from '../../components/tv';
import { searchOMDB } from '../../lib/services/omdb';
import type { OMDBResult } from '../../lib/services/omdb';
import { fetchIMDbSuggestions, type IMDbSuggestion } from '../../lib/services/imdbSuggestions';
import { radii, spacing } from '../../theme';

const MAX_VISIBLE_RESULTS = 15;
const DEBOUNCE_MS = 350;
const OMDB_DEBOUNCE_MS = 300;

export default function SearchScreen() {
  const { colors, accent } = useTheme();
  const { data, addSearchHistory, removeSearchHistory, clearSearchHistory } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<SearchStackParamList>>();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<IMDbSuggestion[]>([]);
  const [searchResults, setSearchResults] = useState<OMDBResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchFieldRef = useRef<any>(null);
  const suppressSuggestionsRef = useRef(false);
  const omdbCancelledRef = useRef(false);
  const suggestionsAbortController = useRef<AbortController | null>(null);

  const searchHistory = useMemo(() => data.searchHistory, [data.searchHistory]);

  // Debounced IMDb search suggestions with AbortController
  useEffect(() => {
    if (suggestionsAbortController.current) {
      suggestionsAbortController.current.abort();
    }
    suggestionsAbortController.current = new AbortController();
    const signal = suggestionsAbortController.current.signal;

    let cancelled = false;
    const timer = setTimeout(async () => {
      const clean = query.trim();
      if (clean.length >= 2 && !suppressSuggestionsRef.current && !signal.aborted) {
        try {
          const results = await fetchIMDbSuggestions(clean, signal);
          if (!cancelled && !signal.aborted) {
            setSuggestions(results);
          }
        } catch {
          if (!cancelled && !signal.aborted) {
            setSuggestions([]);
          }
        }
      } else if (query.length === 0 && !cancelled && !signal.aborted) {
        setSuggestions([]);
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // Debounced OMDB search with cancelled flag (no AbortController)
  useEffect(() => {
    omdbCancelledRef.current = false;
    const timer = setTimeout(async () => {
      if (query.length >= 2) {
        setSearchError(null);
        setIsSearching(true);
        try {
          const results = await searchOMDB(query);
          if (omdbCancelledRef.current) {
            return;
          }
          if (results.length > 0) {
            const uniqueResults = results.reduce((acc, current) => {
              const x = acc.find(
                (item: OMDBResult) => item.imdbID === current.imdbID,
              );
              if (!x) {
                return acc.concat([current]);
              }
              return acc;
            }, [] as OMDBResult[]);
            setSearchResults(uniqueResults.slice(0, MAX_VISIBLE_RESULTS));
          }
        } catch {
          if (!omdbCancelledRef.current) {
            setSearchResults([]);
          }
        } finally {
          if (!omdbCancelledRef.current) {
            setIsSearching(false);
          }
        }
      } else if (query.length === 0 && !omdbCancelledRef.current) {
        setSearchResults([]);
        setSearchError(null);
        setIsSearching(false);
      }
    }, OMDB_DEBOUNCE_MS);
    return () => {
      omdbCancelledRef.current = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleTextChange = useCallback((text: string) => {
    suppressSuggestionsRef.current = false;
    setQuery(text);
  }, []);

  const handleClear = useCallback(() => {
    suppressSuggestionsRef.current = false;
    setQuery('');
    setSuggestions([]);
    setSearchResults([]);
    setSearchError(null);
    setIsSearching(false);
  }, []);

  const handleSearch = useCallback(
    (text: string) => {
      Keyboard.dismiss();
      suppressSuggestionsRef.current = true;
      setSuggestions([]);
      const trimmed = text.trim();
      if (trimmed) {
        addSearchHistory(trimmed);
        setQuery(trimmed);
        navigation.navigate('SearchResults', { filter: trimmed });
      }
    },
    [addSearchHistory, navigation],
  );

  const handleSelectSuggestion = useCallback(
    (title: string) => {
      Keyboard.dismiss();
      suppressSuggestionsRef.current = true;
      setSuggestions([]);
      setQuery(title);
      handleSearch(title);
    },
    [handleSearch],
  );

  const handleFillSuggestion = useCallback((title: string) => {
    suppressSuggestionsRef.current = false;
    setQuery(title);
    searchFieldRef.current?.focus();
  }, []);

  const removeHistoryItem = useCallback(
    (search: string) => {
      removeSearchHistory(search);
    },
    [removeSearchHistory],
  );

  const clearHistory = useCallback(() => {
    clearSearchHistory();
  }, [clearSearchHistory]);

  const handleResultPress = useCallback(
    (title: string) => {
      const prevSearches = searchHistory;
      if (!prevSearches.includes(title)) {
        addSearchHistory(title);
      }
      handleSearch(title);
    },
    [searchHistory, handleSearch, addSearchHistory],
  );

  const handleSubmit = useCallback(() => {
    handleSearch(query);
  }, [query, handleSearch]);

  const showSuggestions =
    query.trim().length >= 2 && suggestions.length > 0;

  const renderSearchResult = useCallback(
    ({ item }: { item: OMDBResult }) => (
      <TVFocusable
        key={item.imdbID}
        accessibilityRole="button"
        accessibilityLabel={`Search result: ${item.Title}`}
        onPress={() => handleResultPress(item.Title)}
        borderRadius={14}
        focusBorderColor={accent.color}
        style={styles.resultItem}>
        <View style={[styles.resultRow, { backgroundColor: colors.surfaceContainerLow }]}>
          <View style={[styles.resultIcon, { backgroundColor: accent.soft }]}>
            <MaterialCommunityIcons
              name={item.Type === 'series' ? 'television' : 'movie-open'}
              size={22}
              color={accent.color}
            />
          </View>
          <View style={styles.resultInfo}>
            <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={1}>
              {item.Title}
            </Text>
            <Text style={[styles.resultSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {item.Type === 'series' ? 'TV Show' : 'Movie'} • {item.Year}
            </Text>
          </View>
          <MaterialCommunityIcons
            name="arrow-top-right"
            size={20}
            color={colors.textMuted}
          />
        </View>
      </TVFocusable>
    ),
    [colors, accent, handleResultPress],
  );

  const renderSuggestion = useCallback(
    ({ item }: { item: IMDbSuggestion }) => (
      <TVFocusable
        key={item.title}
        accessibilityRole="button"
        accessibilityLabel={`Search suggestion ${item.title}`}
        onPress={() => handleSelectSuggestion(item.title)}
        borderRadius={14}
        focusBorderColor={accent.color}
        style={[styles.suggestionItem, { backgroundColor: colors.surfaceContainerLow }]}>
        <MaterialCommunityIcons
          name={item.type === 'tv' ? 'television' : 'filmstrip'}
          size={22}
          color={colors.textMuted}
        />
        <Text style={[styles.suggestionText, { color: colors.text }]} numberOfLines={1}>
          {item.title}
        </Text>
        <TVFocusable
          onPress={() => handleFillSuggestion(item.title)}
          accessibilityRole="button"
          accessibilityLabel={`Edit search with ${item.title}`}
          borderRadius={8}
          focusBorderColor={accent.color}
          style={styles.suggestionFill}>
          <MaterialCommunityIcons
            name="arrow-top-left"
            size={20}
            color={colors.textMuted}
          />
        </TVFocusable>
      </TVFocusable>
    ),
    [colors, accent, handleSelectSuggestion, handleFillSuggestion],
  );

  const renderHistoryItem = useCallback(
    ({ item }: { item: string }) => (
      <TVFocusable
        key={item}
        accessibilityRole="button"
        accessibilityLabel={`Search ${item} from history`}
        onPress={() => handleSearch(item)}
        borderRadius={14}
        focusBorderColor={accent.color}
        style={[styles.historyItem, { backgroundColor: colors.surfaceContainerLow }]}>
        <MaterialCommunityIcons name="history" size={22} color={colors.textMuted} />
        <Text style={[styles.historyText, { color: colors.text }]} numberOfLines={1}>
          {item}
        </Text>
        <TVFocusable
          onPress={() => removeHistoryItem(item)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item} from recent searches`}
          borderRadius={8}
          style={styles.historyRemove}>
          <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} />
        </TVFocusable>
      </TVFocusable>
    ),
    [colors, removeHistoryItem, handleSearch],
  );

  return (
    <AppScreen scroll={false}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: accent.color }]}>
          Search across all providers
        </Text>
        <View style={[styles.searchRow, { backgroundColor: colors.surfaceContainerHigh }]}>
          <Ionicons name="search-outline" size={20} color={accent.color} />
          <TextInput
            ref={searchFieldRef}
            value={query}
            onChangeText={handleTextChange}
            onSubmitEditing={handleSubmit}
            placeholder="Search anime..."
            placeholderTextColor={accent.color}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={[styles.input, { color: colors.text }]}
          />
          {query.length > 0 ? (
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={handleClear}
              borderRadius={8}
              focusBorderColor={accent.color}
              style={styles.clearBtn}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TVFocusable>
          ) : null}
        </View>
        {searchError && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color="#EF4444" />
            <Text style={[styles.errorText, { color: '#EF4444' }]}>{searchError}</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        {showSuggestions ? (
          <FlatList
            data={suggestions}
            keyExtractor={(item) => item.title}
            renderItem={renderSuggestion}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.suggestionsList}
            keyboardShouldPersistTaps="handled"
          />
        ) : searchResults.length > 0 ? (
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item.imdbID}
            renderItem={renderSearchResult}
            contentContainerStyle={{ paddingTop: 4 }}
            showsVerticalScrollIndicator={false}
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            windowSize={10}
            initialNumToRender={10}
            keyboardShouldPersistTaps="handled"
          />
        ) : searchHistory.length > 0 ? (
          <View style={styles.historyBlock}>
            <View style={styles.historyHeader}>
              <Text style={[styles.historyTitle, { color: accent.color }]}>
                Recent Searches
              </Text>
              <TVFocusable
                accessibilityRole="button"
                accessibilityLabel="Clear search history"
                onPress={clearHistory}
                borderRadius={8}
                focusBorderColor={accent.color}
                style={styles.clearHistoryBtn}>
                <Text style={[styles.clearText, { color: accent.color }]}>
                  Clear all
                </Text>
              </TVFocusable>
            </View>
            <FlatList
              data={searchHistory}
              keyExtractor={(item, index) => `${item}-${index}`}
              renderItem={renderHistoryItem}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.historyRow}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyCircle, { backgroundColor: accent.soft }]}>
              <MaterialCommunityIcons
                name="magnify"
                size={32}
                color={accent.color}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: accent.color }]}>
              Your next watch starts here
            </Text>
            <Text style={[styles.emptySubtitle, { color: accent.color }]}>
              Search by title, then browse every provider in one place
            </Text>
          </View>
        )}
      </View>
    </AppScreen>
  );
}

const borderColor = '#333333';

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '400',
    marginTop: spacing.md,
  },
  searchRow: {
    height: 52,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 16,
    marginTop: 18,
    marginBottom: 12,
  },
  input: { flex: 1, fontSize: 16, fontWeight: '400', paddingVertical: 0 },
  searchLoading: { marginRight: 8 },
  clearBtn: {
    padding: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: spacing.sm,
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  suggestionsContainer: {
    marginHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  suggestionsList: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    marginBottom: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 2.5,
    borderColor: 'transparent',
  },
  suggestionFill: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    marginVertical: -8,
    marginRight: -8,
    borderRadius: 18,
  },
  suggestionText: {
    flex: 1,
    fontSize: 16,
    marginLeft: 12,
  },
  resultItem: {
    paddingHorizontal: 16,
    paddingVertical: 5,
  },
  resultRow: {
    alignItems: 'center',
    flexDirection: 'row',
    padding: 14,
    borderRadius: 20,
  },
  resultIcon: {
    alignItems: 'center',
    borderRadius: 16,
    height: 44,
    justifyContent: 'center',
    marginRight: 14,
    width: 44,
  },
  resultInfo: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: 0.15,
  },
  resultSubtitle: {
    fontSize: 12,
    letterSpacing: 0.4,
    marginTop: 2,
  },
  historyBlock: {
    marginHorizontal: 16,
    marginBottom: spacing.lg,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  clearHistoryBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearText: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  historyRow: {
    paddingBottom: 20,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    marginBottom: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 2.5,
    borderColor: 'transparent',
  },
  historyText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 12,
  },
  historyRemove: {
    marginLeft: 8,
    padding: 4,
    borderRadius: 16,
  },
  browseProvidersBtn: {
    marginTop: spacing.md,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
  },
  browseProvidersText: { fontSize: 14, fontWeight: '900' },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyCircle: {
    marginBottom: 20,
    borderRadius: 28,
    height: 76,
    width: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '400',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    fontWeight: '400',
    marginTop: 4,
    textAlign: 'center',
  },
});
