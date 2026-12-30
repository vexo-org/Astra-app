import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../../lib/navigation/navigationRef';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { TVFocusable } from '../../components/tv';
import ProviderIcon from '../../components/ProviderIcon';
import { NetworkPreference } from '../../components/NetworkPreference';
import { useProviderLibrary } from '../../context/ProviderLibraryContext';
import { M3_TYPE, radii, spacing } from '../../theme';
import {getWatchHistory, isNsfwWatchHistoryEnabled, isWatchHistoryEnabled} from '../../lib/player/watchHistory';

interface MenuItem {
  title: string;
  description?: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}

export default function SettingsScreen() {
  const { colors, accent } = useTheme();
  const { installedProviders, activeProvider, setActiveProvider } = useProviderLibrary();
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const [query, setQuery] = useState('');
  const [historySummary, setHistorySummary] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!isWatchHistoryEnabled()) {
        setHistorySummary('Off');
        return;
      }
      const nsfw = isNsfwWatchHistoryEnabled();
      const count = getWatchHistory().filter(entry => !entry.adult || nsfw).length;
      setHistorySummary(count > 0 ? `On • ${count} ${count === 1 ? 'title' : 'titles'}` : 'On');
    }, []),
  );

  const items = useMemo<MenuItem[]>(
    () => [
      { title: 'Provider Manager', description: 'Install, update, and test provider extensions', icon: 'cube-outline', onPress: () => navigation.navigate('Extensions') },
      { title: 'Watch history', description: historySummary || 'Off', icon: 'time-outline', onPress: () => navigation.navigate('WatchHistory') },
      { title: 'Appearance', icon: 'color-palette-outline', onPress: () => navigation.navigate('Appearance') },
      { title: 'Player settings', icon: 'play-circle-outline', onPress: () => navigation.navigate('PlayerSettings') },
      { title: 'Preferences', icon: 'options-outline', onPress: () => navigation.navigate('Preferences') },
      { title: 'Data management', description: 'Backups, custom sources, and sync', icon: 'server-outline', onPress: () => navigation.navigate('DataManagement') },
      { title: 'About & Updates', icon: 'information-circle-outline', onPress: () => navigation.navigate('About') },
    ],
    [navigation, historySummary],
  );

  const trimmed = query.trim().toLowerCase();
  const results = trimmed
    ? items.filter((item) => item.title.toLowerCase().includes(trimmed) || (item.description ?? '').toLowerCase().includes(trimmed))
    : [];

  return (
    <AppScreen>
      <View style={styles.headerRow}>
        <Text style={[M3_TYPE.headlineLargeEmphasized, styles.headerTitle, { color: colors.text }]}>Settings</Text>
      </View>

      <View style={[styles.searchBar, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={20} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search settings"
          placeholderTextColor={colors.textMuted}
          selectionColor={accent.color}
          returnKeyType="search"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query.length > 0 ? (
          <TVFocusable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} borderRadius={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TVFocusable>
        ) : null}
      </View>

      {trimmed ? (
        results.length > 0 ? (
          <SettingsGroup title="Results">
            {results.map((item, index) => (
              <SettingRow
                key={item.title}
                title={item.title}
                description={item.description}
                icon={item.icon}
                onPress={item.onPress}
                divider={index !== results.length - 1}
              />
            ))}
          </SettingsGroup>
        ) : (
          <View style={styles.noResults}>
            <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted }]}>No settings match “{query.trim()}”.</Text>
          </View>
        )
      ) : (
        <>
          <SettingsGroup title="Content Provider">
            {installedProviders.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.providerScroll}
                contentContainerStyle={styles.providerContent}>
                {installedProviders.map((p) => {
                  const isActive = activeProvider?.value === p.value && activeProvider?.source?.author === p.source?.author;
                  return (
                    <TVFocusable
                      key={`${p.source?.author}_${p.value}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={p.display_name}
                      onPress={() => setActiveProvider(p)}
                      borderRadius={14}
                      focusBorderColor={accent.color}
                      style={[
                        styles.providerCard,
                        {
                          backgroundColor: isActive ? colors.secondaryContainer : colors.surfaceContainerHigh,
                          borderColor: isActive ? accent.color : colors.border,
                        },
                      ]}>
                      <ProviderIcon uri={p.icon} name={p.display_name} size={26} color={isActive ? colors.onSecondaryContainer : accent.color} />
                      <Text
                        style={[M3_TYPE.labelMediumEmphasized, styles.providerName, { color: isActive ? colors.onSecondaryContainer : colors.text }]}
                        numberOfLines={1}>
                        {p.display_name}
                      </Text>
                      {isActive ? (
                        <Ionicons name="checkmark-circle" size={18} color={colors.onSecondaryContainer} style={styles.providerCheck} />
                      ) : null}
                    </TVFocusable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={[M3_TYPE.bodyMedium, styles.noProviders, { color: colors.textMuted }]}>No providers installed</Text>
            )}
          </SettingsGroup>

          <SettingsGroup title="Provider tools">
            <SettingRow
              title="Provider Manager"
              description="Install, update, and test provider extensions"
              icon="cube-outline"
              onPress={() => navigation.navigate('Extensions')}
              divider={false}
            />
          </SettingsGroup>

          <SettingsGroup title="Accounts">
            <SettingRow
              title="Watch history"
              description={historySummary || 'Off'}
              icon="time-outline"
              onPress={() => navigation.navigate('WatchHistory')}
              divider={false}
            />
          </SettingsGroup>

          <SettingsGroup title="Network">
            <NetworkPreference />
          </SettingsGroup>

          <SettingsGroup title="Options">
            <SettingRow title="Appearance" icon="color-palette-outline" onPress={() => navigation.navigate('Appearance')} />
            <SettingRow title="Player settings" icon="play-circle-outline" onPress={() => navigation.navigate('PlayerSettings')} />
            <SettingRow title="Preferences" icon="options-outline" onPress={() => navigation.navigate('Preferences')} divider={false} />
          </SettingsGroup>

          <SettingsGroup title="Data Management">
            <SettingRow
              title="Data management"
              description="Backups, custom sources, and sync"
              icon="server-outline"
              onPress={() => navigation.navigate('DataManagement')}
              divider={false}
            />
          </SettingsGroup>

          <SettingsGroup title="About">
            <SettingRow title="About & Updates" icon="information-circle-outline" onPress={() => navigation.navigate('About')} divider={false} />
          </SettingsGroup>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: { paddingHorizontal: 4, marginTop: 8, marginBottom: 12 },
  headerTitle: { flex: 1 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: spacing.lg,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  providerScroll: { flexGrow: 0, paddingHorizontal: 12, paddingVertical: 12 },
  providerContent: { gap: 12 },
  providerCard: {
    width: 132,
    height: 84,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  providerName: { marginTop: 9, textAlign: 'center' },
  providerCheck: { position: 'absolute', right: 8, top: 8 },
  noProviders: { paddingHorizontal: 12, paddingVertical: 12 },
  noResults: { paddingHorizontal: 16, paddingVertical: 24 },
});