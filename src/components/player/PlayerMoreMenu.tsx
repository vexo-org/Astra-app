import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PLAYER_CONTROL_META, type PlayerControlId } from '../../lib/player/controlLayout';
import { radii } from '../../theme';
import { TVFocusable } from '../tv/TVFocusable';

interface PlayerMoreMenuProps {
  visible: boolean;
  controls: PlayerControlId[];
  accentColor: string;
  speedLabel?: string;
  sleepLabel?: string;
  resizeLabel?: string;
  decoderLabel?: string;
  onClose: () => void;
  onControlPress: (id: PlayerControlId) => void;
}

export const PlayerMoreMenu = memo(
  function PlayerMoreMenu({
    visible,
    controls,
    accentColor,
    speedLabel,
    sleepLabel,
    resizeLabel,
    decoderLabel,
    onClose,
    onControlPress,
  }: PlayerMoreMenuProps) {
    const resolveDetail = (id: PlayerControlId) => {
      if (id === 'speed' && speedLabel) return speedLabel;
      if (id === 'sleep' && sleepLabel) return sleepLabel;
      if (id === 'resize' && resizeLabel) return resizeLabel;
      if (id === 'decoder' && decoderLabel) return decoderLabel;
      return PLAYER_CONTROL_META[id].label;
    };

    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
        statusBarTranslucent
        navigationBarTranslucent>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.modalCard}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Player Settings</Text>
            <TVFocusable
              accessibilityRole="button"
              accessibilityLabel="Close settings"
              onPress={onClose}
              borderRadius={20}
              style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={22} color="#DDD" />
            </TVFocusable>
          </View>
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}>
            {controls.map((id) => {
              const meta = PLAYER_CONTROL_META[id];
              const detail = resolveDetail(id);
              return (
                <TVFocusable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={`${meta.title}, ${detail}`}
                  onPress={() => {
                    onClose();
                    onControlPress(id);
                  }}
                  borderRadius={radii.md}
                  style={styles.menuRow}>
                  <View style={styles.menuIconBox}>
                    <MaterialCommunityIcons
                      name={meta.icon}
                      size={22}
                      color={accentColor}
                    />
                  </View>
                  <View style={styles.menuTextCol}>
                    <Text numberOfLines={1} style={styles.menuTitle}>
                      {meta.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.menuDetail}>
                      {detail}
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color="rgba(255,255,255,0.35)"
                  />
                </TVFocusable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    );
  },
);

const absoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

const styles = StyleSheet.create({
  backdrop: {
    ...absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  modalCard: {
    position: 'absolute',
    top: '12%',
    left: '6%',
    right: '6%',
    bottom: '12%',
    backgroundColor: '#141414F5',
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#262626',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 12,
    gap: 6,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 56,
    backgroundColor: '#202020',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
  },
  menuTitle: {
    color: '#EEEEEE',
    fontSize: 14,
    fontWeight: '600',
  },
  menuDetail: {
    color: '#999999',
    fontSize: 12,
    marginTop: 2,
  },
});