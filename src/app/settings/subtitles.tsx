import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SettingsStackParamList } from '../../lib/navigation/navigationRef';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp, useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { SettingRow } from '../../components/SettingRow';
import { SettingsSliderRow } from '../../components/SettingsSliderRow';
import { TVFocusable } from '../../components/tv';
import { edgeShadowStyle, FONT_FAMILY_MAP } from '../../components/player/PlayerSubtitleStyleEditor';
import { M3_TYPE, spacing } from '../../theme';

const FONT_OPTIONS = [
  { id: 'default', name: 'Default (System)', fontFam: undefined },
  { id: 'sans-serif', name: 'Sans-Serif', fontFam: 'sans-serif' },
  { id: 'serif', name: 'Serif', fontFam: 'serif' },
  { id: 'monospace', name: 'Monospace', fontFam: 'monospace' },
  { id: 'casual', name: 'Casual', fontFam: 'sans-serif-condensed' },
  { id: 'cursive', name: 'Cursive', fontFam: 'cursive' },
] as const;

const COLOR_OPTIONS = [
  { color: '#FFFFFF', name: 'White' },
  { color: '#FFFF00', name: 'Yellow' },
  { color: '#00FFFF', name: 'Cyan' },
  { color: '#00FF00', name: 'Green' },
  { color: '#FF00FF', name: 'Magenta' },
  { color: '#FFD700', name: 'Gold' },
  { color: '#CCCCCC', name: 'Light Gray' },
] as const;

const EDGE_OPTIONS = [
  { id: 'outline', name: 'Outline (Stroke)', description: 'Crisp outline border around text' },
  { id: 'dropShadow', name: 'Drop Shadow', description: 'Soft shadow beneath text' },
  { id: 'raised', name: 'Raised', description: 'Embossed highlight with depth' },
  { id: 'depressed', name: 'Depressed', description: 'Inset bevel depth shadow' },
  { id: 'none', name: 'None', description: 'Flat text without edge effects' },
] as const;

const EDGE_COLOR_OPTIONS = [
  { color: '#000000', name: 'Black (Default)' },
  { color: '#222222', name: 'Dark Gray' },
  { color: '#555555', name: 'Medium Gray' },
  { color: '#FFFFFF', name: 'White' },
  { color: '#FF0000', name: 'Red' },
  { color: '#0000FF', name: 'Blue' },
  { color: '#FFFF00', name: 'Yellow' },
] as const;

type EdgeType = 'outline' | 'dropShadow' | 'raised' | 'depressed' | 'none';

export default function SubtitlePreferences() {
  const navigation = useNavigation<NativeStackNavigationProp<SettingsStackParamList>>();
  const { colors } = useTheme();
  const { data, updateSettings } = useApp();
  const s = data.settings;

  const fontSize = s.subtitleFontSize;
  const opacity = s.subtitleOpacity;
  const textOpacity = s.subtitleTextOpacity;
  const bottomElevation = s.subtitleBottomPadding;
  const textColor = s.subtitleTextColor;
  const fontFamily = s.subtitleFontFamily;
  const edgeType = s.subtitleEdgeType;
  const edgeColor = s.subtitleEdgeColor;
  const outlineWidth = s.subtitleOutlineWidth;

  const [previewBg, setPreviewBg] = useState<'dark' | 'light'>('dark');
  const [fontModalVisible, setFontModalVisible] = useState(false);
  const [colorModalVisible, setColorModalVisible] = useState(false);
  const [edgeModalVisible, setEdgeModalVisible] = useState(false);
  const [edgeColorModalVisible, setEdgeColorModalVisible] = useState(false);

  const currentFontName = FONT_OPTIONS.find((f) => f.id === fontFamily)?.name || 'Default';
  const currentColorName =
    COLOR_OPTIONS.find((c) => c.color.toLowerCase() === textColor.toLowerCase())?.name || textColor;
  const currentEdgeName = EDGE_OPTIONS.find((e) => e.id === edgeType)?.name || 'Outline';
  const currentEdgeColorName =
    EDGE_COLOR_OPTIONS.find((c) => c.color.toLowerCase() === edgeColor.toLowerCase())?.name ||
    edgeColor;
  const previewFont = FONT_FAMILY_MAP[fontFamily] || undefined;

  const handleReset = () => {
    updateSettings({
      subtitleFontSize: 16,
      subtitleOpacity: 1,
      subtitleTextOpacity: 1,
      subtitleBottomPadding: 10,
      subtitleTextColor: '#FFFFFF',
      subtitleFontFamily: 'default',
      subtitleEdgeType: 'outline',
      subtitleEdgeColor: '#000000',
      subtitleOutlineWidth: 2,
    });
  };

  return (
    <AppScreen>
      <View style={styles.header}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          borderRadius={22}
          style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color={colors.text} />
        </TVFocusable>
        <Text style={[M3_TYPE.headlineLargeEmphasized, { color: colors.text }]}>Subtitle Preferences</Text>
      </View>
      <Text style={[M3_TYPE.bodyLarge, { color: colors.textMuted, marginBottom: spacing.lg }]}>
        Tune subtitle typography, appearance, and placement
      </Text>

      {/* Live Subtitle Preview Card */}
      <View
        style={[
          styles.previewCard,
          { backgroundColor: previewBg === 'dark' ? '#0a0a0f' : '#f5f5f7' },
        ]}>
        <View
          style={[
            styles.previewScene,
            { backgroundColor: previewBg === 'dark' ? '#12131a' : '#ffffff' },
          ]}>
          <View style={styles.previewTopRow}>
            <View style={styles.previewLiveRow}>
              <MaterialCommunityIcons
                name="play-circle-outline"
                size={16}
                color={previewBg === 'dark' ? 'white' : '#12131a'}
              />
              <Text style={[styles.previewLiveText, { color: previewBg === 'dark' ? 'white' : '#12131a' }]}>
                LIVE PREVIEW
              </Text>
            </View>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel={
                previewBg === 'dark' ? 'Switch to light background preview' : 'Switch to dark background preview'
              }
              onPress={() => setPreviewBg((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              borderRadius={20}
              style={[
                styles.previewBgSwitch,
                { backgroundColor: previewBg === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)' },
              ]}>
              <MaterialCommunityIcons
                name={previewBg === 'dark' ? 'weather-sunny' : 'weather-night'}
                size={14}
                color={previewBg === 'dark' ? '#F4F5F8' : '#1E1E24'}
              />
              <Text style={[styles.previewBgText, { color: previewBg === 'dark' ? '#F4F5F8' : '#1E1E24' }]}>
                {previewBg === 'dark' ? 'White BG' : 'Dark BG'}
              </Text>
            </TVFocusable>
          </View>
        </View>
        <View
          style={[
            styles.previewSubBox,
            { backgroundColor: `rgba(0,0,0,${opacity})`, marginBottom: Math.min(Math.max(bottomElevation + 8, 12), 48) },
          ]}>
          <Text
            style={{
              color: textColor,
              opacity: textOpacity,
              fontSize,
              lineHeight: Math.round(fontSize * 1.35),
              fontFamily: previewFont,
              fontWeight: '600',
              textAlign: 'center',
              ...edgeShadowStyle({ edgeType, edgeColor, outlineWidth, textShadow: edgeType !== 'none' }),
            }}>
            Subtitle preview for video playback.
          </Text>
        </View>
      </View>

      <SettingsGroup title="Typography">
        <SettingsSliderRow
          title="Font size"
          description="Size in scaled pixels"
          value={fontSize}
          min={10}
          max={32}
          step={1}
          valueDisplay={`${fontSize} SP`}
          widestValue="32 SP"
          onValueChange={(value) => updateSettings({ subtitleFontSize: value })}
        />
        <SettingRow
          title="Font style"
          description={currentFontName}
          onPress={() => setFontModalVisible(true)}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Appearance">
        <SettingRow
          title="Text color"
          description={currentColorName}
          onPress={() => setColorModalVisible(true)}
        />
        <SettingRow
          title="Edge & shadow effect"
          description={currentEdgeName}
          onPress={() => setEdgeModalVisible(true)}
        />
        {edgeType !== 'none' ? (
          <>
            <SettingRow
              title="Outline & shadow color"
              description={currentEdgeColorName}
              onPress={() => setEdgeColorModalVisible(true)}
            />
            <SettingsSliderRow
              title="Outline & shadow size"
              description="Border and shadow thickness"
              value={outlineWidth}
              min={1}
              max={6}
              step={1}
              valueDisplay={`${outlineWidth}px`}
              widestValue="6px"
              onValueChange={(value) => updateSettings({ subtitleOutlineWidth: value })}
            />
          </>
        ) : null}
        <SettingsSliderRow
          title="Text opacity"
          description="Opacity of subtitle text and its outline"
          value={textOpacity}
          min={0.2}
          max={1}
          step={0.05}
          valueDisplay={`${Math.round(textOpacity * 100)}%`}
          widestValue="100%"
          onValueChange={(value) => updateSettings({ subtitleTextOpacity: parseFloat(value.toFixed(2)) })}
        />
        <SettingsSliderRow
          title="Background opacity"
          description="Opacity of subtitle background box"
          value={opacity}
          min={0}
          max={1}
          step={0.05}
          valueDisplay={`${Math.round(opacity * 100)}%`}
          widestValue="100%"
          onValueChange={(value) => updateSettings({ subtitleOpacity: parseFloat(value.toFixed(2)) })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="Placement">
        <SettingsSliderRow
          title="Bottom elevation"
          description="Distance from the bottom"
          value={bottomElevation}
          min={0}
          max={80}
          step={1}
          valueDisplay={`${bottomElevation}dp`}
          widestValue="80dp"
          onValueChange={(value) => updateSettings({ subtitleBottomPadding: value })}
          divider={false}
        />
      </SettingsGroup>

      <SettingsGroup title="System">
        <SettingRow
          title="Reset to defaults"
          description="Font 16, White, Outline 2px, 100% text and background opacity, Elevation 10"
          onPress={handleReset}
          divider={false}
        />
      </SettingsGroup>

      {/* Font Family Modal */}
      <Modal visible={fontModalVisible} transparent animationType="fade" onRequestClose={() => setFontModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setFontModalVisible(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surfaceContainerHighest }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: 12 }]}>Select Font Style</Text>
            {FONT_OPTIONS.map((opt) => {
              const selected = opt.id === fontFamily;
              return (
                <TVFocusable
                  key={opt.id}
                  borderRadius={16}
                  accessibilityRole="button"
                  accessibilityLabel={opt.name}
                  onPress={() => {
                    updateSettings({ subtitleFontFamily: opt.id });
                    setFontModalVisible(false);
                  }}
                  style={[styles.modalRow, { backgroundColor: selected ? colors.surfaceContainerHigh : 'transparent' }]}>
                  <Text style={{ fontFamily: opt.fontFam, fontSize: 16, color: selected ? colors.text : colors.textMuted }}>
                    {opt.name}
                  </Text>
                  {selected ? <MaterialIcons name="check" size={20} color={colors.text} /> : null}
                </TVFocusable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Text Color Modal */}
      <Modal visible={colorModalVisible} transparent animationType="fade" onRequestClose={() => setColorModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setColorModalVisible(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surfaceContainerHighest }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: 12 }]}>Select Text Color</Text>
            {COLOR_OPTIONS.map((opt) => {
              const selected = opt.color.toLowerCase() === textColor.toLowerCase();
              return (
                <TVFocusable
                  key={opt.color}
                  borderRadius={16}
                  accessibilityRole="button"
                  accessibilityLabel={opt.name}
                  onPress={() => {
                    updateSettings({ subtitleTextColor: opt.color });
                    setColorModalVisible(false);
                  }}
                  style={[styles.modalRow, { backgroundColor: selected ? colors.surfaceContainerHigh : 'transparent' }]}>
                  <View style={styles.modalColorRow}>
                    <View style={[styles.modalSwatch, { backgroundColor: opt.color }]} />
                    <Text style={{ fontSize: 16, color: selected ? colors.text : colors.textMuted }}>{opt.name}</Text>
                  </View>
                  {selected ? <MaterialIcons name="check" size={20} color={colors.text} /> : null}
                </TVFocusable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edge Effect Modal */}
      <Modal visible={edgeModalVisible} transparent animationType="fade" onRequestClose={() => setEdgeModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEdgeModalVisible(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surfaceContainerHighest }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: 12 }]}>Select Edge Effect</Text>
            {EDGE_OPTIONS.map((opt) => {
              const selected = opt.id === edgeType;
              return (
                <TVFocusable
                  key={opt.id}
                  borderRadius={16}
                  accessibilityRole="button"
                  accessibilityLabel={opt.name}
                  onPress={() => {
                    updateSettings({ subtitleEdgeType: opt.id as EdgeType });
                    setEdgeModalVisible(false);
                  }}
                  style={[styles.modalRow, { backgroundColor: selected ? colors.surfaceContainerHigh : 'transparent' }]}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: selected ? colors.text : colors.textMuted }}>{opt.name}</Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{opt.description}</Text>
                  </View>
                  {selected ? <MaterialIcons name="check" size={20} color={colors.text} /> : null}
                </TVFocusable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edge Color Modal */}
      <Modal visible={edgeColorModalVisible} transparent animationType="fade" onRequestClose={() => setEdgeColorModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEdgeColorModalVisible(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.surfaceContainerHighest }]} onPress={(e) => e.stopPropagation()}>
            <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginBottom: 12 }]}>Select Outline & Shadow Color</Text>
            {EDGE_COLOR_OPTIONS.map((opt) => {
              const selected = opt.color.toLowerCase() === edgeColor.toLowerCase();
              return (
                <TVFocusable
                  key={opt.color}
                  borderRadius={16}
                  accessibilityRole="button"
                  accessibilityLabel={opt.name}
                  onPress={() => {
                    updateSettings({ subtitleEdgeColor: opt.color });
                    setEdgeColorModalVisible(false);
                  }}
                  style={[styles.modalRow, { backgroundColor: selected ? colors.surfaceContainerHigh : 'transparent' }]}>
                  <View style={styles.modalColorRow}>
                    <View style={[styles.modalSwatch, { backgroundColor: opt.color }]} />
                    <Text style={{ fontSize: 16, color: selected ? colors.text : colors.textMuted }}>{opt.name}</Text>
                  </View>
                  {selected ? <MaterialIcons name="check" size={20} color={colors.text} /> : null}
                </TVFocusable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', flexDirection: 'row', marginBottom: spacing.xl },
  backButton: { alignItems: 'center', height: 44, justifyContent: 'center', marginRight: spacing.sm, width: 44 },
  previewCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    minHeight: 180,
    paddingTop: 54,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 16,
    paddingHorizontal: 16,
    marginBottom: spacing.lg,
  },
  previewScene: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  previewTopRow: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewLiveRow: { flexDirection: 'row', alignItems: 'center', gap: 6, opacity: 0.7 },
  previewLiveText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  previewBgSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  previewBgText: { fontSize: 11, fontWeight: '600' },
  previewSubBox: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    maxWidth: '92%',
    alignItems: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 20 },
  modalCard: { width: '100%', maxWidth: 400, borderRadius: 24, padding: 20 },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 4,
  },
  modalColorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalSwatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)' },
});