import { BasicAlertDialog, Host, RNHostView } from '@expo/ui/jetpack-compose';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useState, useSyncExternalStore } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '../context/AppContext';
import { isTV } from '../lib/tv/constants';
import { M3_TYPE, radii, spacing } from '../theme';
import {
  getConsentRequests,
  subscribeConsent,
  type ConsentRequest,
} from '../lib/services/verificationConsentStore';

const ConsentContent = ({ request }: { request: ConsentRequest }) => {
  const { colors, accent } = useTheme();
  const [remember, setRemember] = useState(false);
  const { height } = useWindowDimensions();

  let origin = '';
  try {
    origin = new URL(request.url).origin;
  } catch {
    origin = request.url;
  }

  const dismiss = () => request.finish(false);

  const content = (
    <>
      <ScrollView
        style={{ maxHeight: Math.max(180, height * 0.42) }}
        showsVerticalScrollIndicator={false}>
        <MaterialIcons name="open-in-new" size={26} color={accent.color} />
        <Text style={[M3_TYPE.titleLarge, { color: colors.text, marginTop: spacing.md }]}>
          Open provider website?
        </Text>
        <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted, marginTop: spacing.md }]}>
          {request.provider} wants to open a separate window to verify access to its website.
        </Text>
        <Text
          style={[
            M3_TYPE.bodyMedium,
            {
              color: colors.text,
              backgroundColor: colors.surfaceContainerHighest,
              padding: spacing.md,
              borderRadius: radii.md,
              marginTop: spacing.md,
              overflow: 'hidden',
            },
          ]}>
          {origin}
        </Text>
        <Text style={[M3_TYPE.bodyMedium, { color: colors.text, marginVertical: spacing.md }]}>
          Only enter personal information in this window if you trust the provider and website.
        </Text>
        <Text style={[M3_TYPE.bodySmall, { color: colors.textMuted }]}>
          Remembering applies to all providers. Change it in Settings → Preferences → Provider
          verification windows.
        </Text>
      </ScrollView>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel="Remember my choice"
        accessibilityState={{ checked: remember }}
        onPress={() => setRemember(value => !value)}
        style={styles.rememberRow}>
        <MaterialIcons
          name={remember ? 'check-box' : 'check-box-outline-blank'}
          size={24}
          color={accent.color}
        />
        <Text style={[M3_TYPE.bodyMedium, { color: colors.text }]}>Remember my choice</Text>
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={() => request.finish(false, remember)}
          style={[styles.actionBtn, { backgroundColor: colors.surfaceContainerHighest }]}>
          <Text style={[M3_TYPE.labelLarge, { color: colors.text }]}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Allow"
          onPress={() => request.finish(true, remember)}
          style={[styles.actionBtn, { backgroundColor: accent.color }]}>
          <Text style={[M3_TYPE.labelLarge, { color: colors.onPrimary }]}>Allow</Text>
        </Pressable>
      </View>
    </>
  );

  if (isTV) {
    return (
      <Modal transparent visible animationType="fade" onRequestClose={dismiss}>
        <View style={styles.tvScrim}>
          <Pressable
            focusable={false}
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={dismiss}
          />
          <View style={[styles.tvCard, { borderColor: colors.border }]}>{content}</View>
        </View>
      </Modal>
    );
  }

  return (
    <View pointerEvents="box-none" style={styles.hostWrap}>
      <Host matchContents>
        <BasicAlertDialog onDismissRequest={dismiss}>
          <RNHostView matchContents>
            <View
              style={[
                styles.phoneCard,
                { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.border },
              ]}>
              {content}
            </View>
          </RNHostView>
        </BasicAlertDialog>
      </Host>
    </View>
  );
};

export default function VerificationConsentDialog() {
  const requests = useSyncExternalStore(subscribeConsent, getConsentRequests, getConsentRequests);
  const request = requests.length > 0 ? requests[0] : undefined;
  if (!request) return null;
  return <ConsentContent key={request.id} request={request} />;
}

const styles = StyleSheet.create({
  hostWrap: {
    left: 0,
    position: 'absolute',
    top: 0,
    zIndex: 1000,
  },
  phoneCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 28,
    maxWidth: 420,
    width: 340,
    padding: spacing.xl,
    borderWidth: 1,
  },
  tvScrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  tvCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: radii.xl,
    maxWidth: 480,
    width: '90%',
    padding: spacing.xl,
    borderWidth: 1,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    marginVertical: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
  actionBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
  },
});