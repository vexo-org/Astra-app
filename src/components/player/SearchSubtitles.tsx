import {
  View,
  Pressable,
  Modal,
  TextInput,
  ActivityIndicator,
  ToastAndroid,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import { PlayerMenuRow } from './PlayerMenuRow';
import { radii, darkColors } from '../../theme';
import DropdownField from '../ui/DropdownField';

export interface FoundSubtitle {
  type: 'subtitle';
  language: string;
  title: string;
  uri: string;
}

const subLanguageIds = [
  { name: 'English', id: 'eng' },
  { name: 'Spanish', id: 'spa' },
  { name: 'French', id: 'fre' },
  { name: 'German', id: 'ger' },
  { name: 'Italian', id: 'ita' },
  { name: 'Portuguese', id: 'por' },
  { name: 'Russian', id: 'rus' },
  { name: 'Chinese', id: 'chi' },
  { name: 'Japanese', id: 'jpn' },
  { name: 'Korean', id: 'kor' },
  { name: 'Arabic', id: 'ara' },
  { name: 'Hindi', id: 'hin' },
  { name: 'Dutch', id: 'dut' },
  { name: 'Swedish', id: 'swe' },
  { name: 'Polish', id: 'pol' },
  { name: 'Turkish', id: 'tur' },
  { name: 'Danish', id: 'dan' },
  { name: 'Norwegian', id: 'nor' },
  { name: 'Finnish', id: 'fin' },
  { name: 'Vietnamese', id: 'vie' },
  { name: 'Indonesian', id: 'ind' },
];

const SearchSubtitles = ({
  searchQuery,
  setSearchQuery,
  onAddSubtitle,
  renderTrigger,
}: {
  searchQuery: string;
  setSearchQuery: (text: string) => void;
  onAddSubtitle: (track: FoundSubtitle) => void;
  renderTrigger?: (open: () => void) => React.ReactNode;
}) => {
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [season, setSeason] = useState('');
  const [episode, setEpisode] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [subId, setSubId] = useState('eng');

  const searchSubtitles = async () => {
    if (loading || !searchQuery.trim()) return;
    try {
      setError('');
      setLoading(true);
      const response = await fetch(
        `https://rest.opensubtitles.org/search${
          episode ? '/episode-' + episode : ''
        }${
          searchQuery?.startsWith('tt') ? '/imdbid-' : '/query-'
        }${encodeURIComponent(searchQuery.toLocaleLowerCase())}${
          season ? '/season-' + season : ''
        }${
          subId ? '/sublanguageid-' + subId : ''
        }`,
        {
          method: 'GET',
          headers: {
            'x-user-agent': 'VLSub 0.10.2',
          },
        },
      );
      if (!response.ok) throw new Error(`Subtitle search failed (${response.status})`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Unexpected subtitle search response');
      setLoading(false);
      if (data.length === 0) {
        setError('No Results Found');
        setSearchResults([]);
        return;
      }
      setSearchResults(data);
    } catch (e: any) {
      setLoading(false);
      setError(e?.message);
      ToastAndroid.show('Error fetching subtitles', ToastAndroid.SHORT);
    }
  };

  return (
    <View>
      {renderTrigger ? (
        renderTrigger(() => setSearchModalVisible(true))
      ) : (
        <PlayerMenuRow
          title="Search subtitles online"
          detail="Find a subtitle from OpenSubtitles"
          accentColor={darkColors.primary}
          icon="travel-explore"
          onPress={() => setSearchModalVisible(true)}
        />
      )}
      <Modal
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        visible={searchModalVisible}
        onRequestClose={() => setSearchModalVisible(false)}>
        <SafeAreaView
          edges={['top', 'bottom', 'left', 'right']}
          style={{ flex: 1, backgroundColor: darkColors.background }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}>
            <View
              style={{
                flex: 1,
                alignSelf: 'center',
                width: '100%',
                maxWidth: 1120,
                paddingHorizontal: 16,
                minWidth: 0,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
                <Pressable
                  accessibilityLabel="Close subtitle search"
                  accessibilityRole="button"
                  focusable
                  hasTVPreferredFocus
                  style={{
                    height: 44,
                    width: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 22,
                    backgroundColor: 'rgba(255,255,255,0.08)',
                  }}
                  onPress={() => setSearchModalVisible(false)}>
                  <MaterialIcons name="arrow-back" size={25} color="white" />
                </Pressable>
                <View style={{ marginLeft: 8, flex: 1, minWidth: 0 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700' }}>
                    Search subtitles
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>
                    Search by title or IMDb ID
                  </Text>
                </View>
              </View>

              <ScrollView
                style={{ flex: 1, minWidth: 0 }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}>
                <View
                  style={{
                    backgroundColor: 'rgba(20,20,20,0.92)',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    borderRadius: radii.lg,
                    padding: 12,
                    marginTop: 8,
                  }}>
                  <TextInput
                    placeholder="Title or IMDb ID"
                    placeholderTextColor="rgba(255,255,255,0.42)"
                    returnKeyType="search"
                    style={{
                      height: 56,
                      borderRadius: radii.lg,
                      paddingHorizontal: 16,
                      fontSize: 16,
                      color: '#FFFFFF',
                      backgroundColor: 'rgba(255,255,255,0.065)',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderWidth: 1,
                    }}
                    onChangeText={setSearchQuery}
                    onSubmitEditing={searchSubtitles}
                    value={searchQuery}
                  />

                  <DropdownField
                    options={subLanguageIds}
                    value={subLanguageIds.find((o) => o.id === subId)}
                    onChange={(option: any) => setSubId(option.id)}
                    placeholder="Language"
                    style={{ marginTop: 12 }}
                  />

                  <View style={{ marginTop: 12, gap: 12 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        accessibilityLabel="Season number (optional)"
                        placeholder="Season"
                        placeholderTextColor="#A9A9A9"
                        keyboardType="numeric"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          minHeight: 56,
                          borderRadius: radii.lg,
                          paddingHorizontal: 16,
                          fontSize: 16,
                          color: '#FFFFFF',
                          backgroundColor: '#222222',
                          borderColor: '#3B3B3B',
                          borderWidth: 1,
                        }}
                        onChangeText={setSeason}
                        value={season}
                      />
                      <TextInput
                        accessibilityLabel="Episode number (optional)"
                        placeholder="Episode"
                        placeholderTextColor="#A9A9A9"
                        keyboardType="numeric"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          minHeight: 56,
                          borderRadius: radii.lg,
                          paddingHorizontal: 16,
                          fontSize: 16,
                          color: '#FFFFFF',
                          backgroundColor: '#222222',
                          borderColor: '#3B3B3B',
                          borderWidth: 1,
                        }}
                        onChangeText={setEpisode}
                        value={episode}
                      />
                    </View>
                    <Pressable
                      accessibilityLabel="Search subtitles"
                      accessibilityRole="button"
                      disabled={loading || !searchQuery.trim()}
                      style={{
                        minHeight: 56,
                        width: '100%',
                        flexDirection: 'row',
                        gap: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: radii.lg,
                        paddingHorizontal: 20,
                        paddingVertical: 12,
                        backgroundColor: loading || !searchQuery.trim() ? '#454545' : '#F0EBE5',
                      }}
                      onPress={searchSubtitles}>
                      {loading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <MaterialIcons
                          name="search"
                          size={24}
                          color={!searchQuery.trim() ? '#D0D0D0' : '#211F1E'}
                        />
                      )}
                      <Text style={{ fontWeight: '700', color: !searchQuery.trim() ? '#D0D0D0' : '#211F1E' }}>
                        {loading ? 'Searching…' : 'Search'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <View style={{ flex: 1, marginTop: 12, minHeight: 160 }}>
                  {loading ? (
                    <View style={{ flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'center' }}>
                      <ActivityIndicator size="large" color="#FFFFFF" />
                    </View>
                  ) : (
                    searchResults.map((result: any) => (
                      <Pressable
                        key={result?.IDSubtitleFile}
                        focusable
                        style={{
                          marginVertical: 6,
                          flexDirection: 'row',
                          alignItems: 'center',
                          borderRadius: radii.lg,
                          padding: 12,
                          backgroundColor: 'rgba(255,255,255,0.055)',
                          borderColor: 'rgba(255,255,255,0.09)',
                          borderWidth: 1,
                        }}
                        onPress={() => {
                          setSearchModalVisible(false);
                          onAddSubtitle({
                            type: 'subtitle',
                            language: result?.ISO639,
                            title:
                              result?.InfoReleaseGroup +
                              ' ' +
                              result?.UserNickName,
                            uri: result?.SubDownloadLink?.replace('.gz', ''),
                          });
                        }}>
                        <View
                          style={{
                            backgroundColor: darkColors.primaryContainer,
                            borderRadius: radii.md,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 8,
                          }}>
                          <Text
                            style={{
                              color: darkColors.onPrimaryContainer,
                              fontSize: 10,
                              fontWeight: '700',
                              textTransform: 'uppercase',
                            }}>
                            {result?.ISO639 || result?.SubLanguageID || 'SUB'}
                          </Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}
                            numberOfLines={1}>
                            {result?.MovieName?.trim() || 'Untitled subtitle'}
                          </Text>
                          <Text
                            style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                            numberOfLines={1}>
                            {[result?.InfoReleaseGroup, result?.UserNickName]
                              .filter(Boolean)
                              .join(' · ') || 'OpenSubtitles'}
                          </Text>
                        </View>
                        <MaterialIcons name="add" size={22} color={darkColors.primary} />
                      </Pressable>
                    ))
                  )}
                  {searchResults.length === 0 && !loading && (
                    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                      <MaterialIcons
                        name={error ? 'error-outline' : 'subtitles'}
                        size={38}
                        color={error ? darkColors.danger : 'rgba(255,255,255,0.5)'}
                      />
                      <Text
                        style={{ marginTop: 8, color: error ? darkColors.danger : 'rgba(255,255,255,0.5)', fontSize: 16, fontWeight: '600' }}>
                        {error || 'Search to find available subtitles'}
                      </Text>
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

export default SearchSubtitles;
