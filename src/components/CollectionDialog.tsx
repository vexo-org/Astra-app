import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTheme } from '../context/AppContext';
import type { Collection } from '../types';
import { M3_TYPE, radii, spacing } from '../theme';

interface CollectionDialogProps {
  visible: boolean;
  collection?: Collection;
  onClose: () => void;
  onSave: (input: { name: string; icon?: string; color?: string }) => void;
  onDelete?: () => void;
}

const ICONS: { key: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { key: 'film-outline', label: 'Film' },
  { key: 'tv-outline', label: 'TV' },
  { key: 'heart-outline', label: 'Favorites' },
  { key: 'bookmark-outline', label: 'Watchlist' },
  { key: 'flame-outline', label: 'Trending' },
  { key: 'star-outline', label: 'Top rated' },
  { key: 'people-outline', label: 'People' },
  { key: 'folder-outline', label: 'Folder' },
  { key: 'musical-notes-outline', label: 'Music' },
  { key: 'game-controller-outline', label: 'Games' },
  { key: 'book-outline', label: 'Books' },
  { key: 'camera-outline', label: 'Camera' },
  { key: 'balloon-outline', label: 'Party' },
  { key: 'briefcase-outline', label: 'Work' },
  { key: 'school-outline', label: 'Learning' },
  { key: 'fitness-outline', label: 'Fitness' },
  { key: 'restaurant-outline', label: 'Food' },
  { key: 'airplane-outline', label: 'Travel' },
  { key: 'paw-outline', label: 'Pets' },
  { key: 'flower-outline', label: 'Nature' },
];

const COLORS = ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#14B8A6', '#3B82F6', '#8B5CF6', '#EC4899', '#A16207', '#64748B'];
const NAME_MAX_LENGTH = 40;

function readableOn(hex: string) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#08080F' : '#FFFFFF';
}

export function CollectionDialog(props: CollectionDialogProps) {
  if (!props.visible) return null;
  return <CollectionDialogContent key={props.collection?.id ?? 'new'} {...props} />;
}

function CollectionDialogContent({ visible, collection, onClose, onSave, onDelete }: CollectionDialogProps) {
  const { colors, accent } = useTheme();
  const { width, height } = useWindowDimensions();
  const [name, setName] = useState(collection?.name ?? '');
  const [icon, setIcon] = useState<string | undefined>(collection?.icon ?? 'film-outline');
  const [color, setColor] = useState<string | undefined>(collection?.color);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [collection?.id]);

  const editing = Boolean(collection);
  const canSave = name.trim().length > 0;
  const dialogWidth = Math.min(width - 32, 400);
  const maxDialogHeight = height * 0.88;

  const close = () => {
    setName('');
    setIcon('film-outline');
    setColor(undefined);
    setConfirmDelete(false);
    onClose();
  };

  const save = () => {
    const value = name.trim();
    if (!value) return;
    onSave({ name: value, icon, color: color ?? accent.color });
    close();
  };

  const handleDelete = () => {
    if (!collection || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDelete();
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <Pressable
          accessible={false}
          focusable={false}
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surfaceContainerHigh,
              borderColor: colors.borderStrong,
              width: dialogWidth,
              maxHeight: maxDialogHeight,
            },
          ]}>
          <Text style={[M3_TYPE.titleLargeEmphasized, { color: colors.text }]}>
            {editing ? 'Edit category' : 'New category'}
          </Text>

          <View style={styles.nameRow}>
            <View style={[styles.iconTile, { backgroundColor: accent.soft }]}>
              <Ionicons
                name={(icon ?? 'folder-outline') as keyof typeof Ionicons.glyphMap}
                size={24}
                color={color || colors.text}
              />
            </View>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={NAME_MAX_LENGTH}
              placeholder="Category name"
              placeholderTextColor={colors.textMuted}
              selectionColor={accent.color}
              autoFocus={!editing}
              returnKeyType="done"
              onSubmitEditing={save}
              style={[
                styles.input,
                { backgroundColor: colors.surfaceContainerHighest, borderColor: colors.borderStrong, color: colors.text },
              ]}
            />
          </View>

          <ScrollView
            style={styles.iconGridScroll}
            contentContainerStyle={styles.iconGrid}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {ICONS.map((option) => {
              const selected = icon === option.key;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.label}
                  onPress={() => setIcon(selected ? undefined : option.key)}
                  style={[
                    styles.iconCell,
                    {
                      backgroundColor: selected ? colors.secondaryContainer : 'transparent',
                      borderColor: selected ? accent.color : 'transparent',
                    },
                  ]}>
                  <Ionicons
                    name={option.key}
                    size={22}
                    color={selected ? colors.text : colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.colorRow}>
            {[undefined, ...COLORS].map((swatch) => {
              const selected = (color ?? accent.color) === (swatch ?? accent.color);
              const fill = swatch ?? colors.text;
              return (
                <Pressable
                  key={swatch ?? 'default'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={swatch ? `Color ${swatch}` : 'Theme color'}
                  onPress={() => setColor(swatch)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: fill, borderColor: selected ? colors.text : 'transparent' },
                  ]}>
                  {selected ? (
                    <Ionicons
                      name="checkmark"
                      size={16}
                      color={swatch ? readableOn(swatch) : colors.onPrimaryContainer}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            {editing && onDelete
              ? renderAction(
                  confirmDelete ? 'Confirm delete' : 'Delete',
                  handleDelete,
                  true,
                  colors,
                  accent.color,
                )
              : renderAction('Cancel', close, false, colors, accent.color)}
            {renderAction(editing ? 'Save' : 'Create', save, true, colors, accent.color, !canSave)}
          </View>
          {editing && confirmDelete ? (
            <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted, marginTop: 8, textAlign: 'center' }]}>
              Titles stay in your library and show under All.
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function renderAction(
  label: string,
  onPress: () => void,
  primary: boolean,
  colors: ReturnType<typeof useTheme>['colors'],
  accentColor: string,
  disabled?: boolean,
) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        {
          backgroundColor: primary ? accentColor : colors.surfaceContainerHighest,
          opacity: disabled ? 0.45 : 1,
        },
      ]}>
      <Text style={[M3_TYPE.labelLargeEmphasized, { color: primary ? '#08080F' : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  dialog: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 22,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.lg,
    height: 52,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '600',
  },
  iconGridScroll: { marginTop: spacing.lg, maxHeight: 180 },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  iconCell: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: spacing.xxl },
  action: {
    flex: 1,
    height: 48,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
});