import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import type {
  ProviderDiagnosticProgressStage,
  ProviderDiagnosticProgress,
} from '../../lib/services/providerDiagnostics';
import LoadingIndicator from '../ui/LoadingIndicator';

export type ProviderTestStepStatus =
  | 'pending'
  | ProviderDiagnosticProgress['status'];

export type ProviderTestStepState = Record<
  ProviderDiagnosticProgressStage,
  ProviderTestStepStatus
>;

interface ProviderTestProgressDialogProps {
  visible: boolean;
  providerName: string;
  steps: ProviderTestStepState;
  resultMessage?: string;
  primary: string;
  onClose: () => void;
}

const stepLabels: {
  stage: ProviderDiagnosticProgressStage;
  label: string;
}[] = [
  { stage: 'catalog', label: 'Catalog' },
  { stage: 'posts', label: 'Show list' },
  { stage: 'metadata', label: 'Metadata' },
  { stage: 'playback', label: 'Playback' },
  { stage: 'streams', label: 'Streams' },
];

const ProviderTestProgressDialog = ({
  visible,
  providerName,
  steps,
  resultMessage,
  primary,
  onClose,
}: ProviderTestProgressDialogProps) => {
  const statuses = Object.values(steps);
  const hasFailed = statuses.some((status) => status === 'failed');
  const hasPassed = statuses.every((status) => status === 'completed');
  const isFinished = hasFailed || hasPassed;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          justifyContent: 'center',
          paddingHorizontal: 20,
        }}>
        <View
          style={{
            backgroundColor: '#18181F',
            borderColor: '#2E2E3A',
            borderWidth: 1,
            borderRadius: 22,
            padding: 20,
            width: '100%',
            maxWidth: 420,
            alignSelf: 'center',
          }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 18,
                  fontWeight: '700',
                }}>
                {hasFailed
                  ? 'Provider test failed'
                  : hasPassed
                    ? 'Provider test passed'
                    : 'Testing provider'}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: '#9CA3AF',
                  fontSize: 13,
                  marginTop: 4,
                }}>
                {providerName}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={{
                alignItems: 'center',
                backgroundColor: '#252530',
                borderRadius: 18,
                height: 32,
                justifyContent: 'center',
                width: 32,
              }}>
              <MaterialCommunityIcons name="close" size={18} color="#9CA3AF" />
            </Pressable>
          </View>

          <View style={{ gap: 8 }}>
            {stepLabels.map(({ stage, label }) => {
              const status = steps[stage];
              return (
                <View
                  key={stage}
                  testID={`provider-test-step-${stage}-${status}`}
                  style={{
                    height: 42,
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 12,
                    backgroundColor: '#20202A',
                    borderRadius: 12,
                  }}>
                  <View
                    style={{
                      marginRight: 10,
                      height: 24,
                      width: 24,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    {status === 'running' ? (
                      <LoadingIndicator size={20} color={primary} />
                    ) : (
                      <MaterialCommunityIcons
                        name={
                          status === 'completed'
                            ? 'check-circle'
                            : status === 'failed'
                              ? 'close-circle'
                              : 'circle-outline'
                        }
                        size={20}
                        color={
                          status === 'completed'
                            ? '#22C55E'
                            : status === 'failed'
                              ? '#EF4444'
                              : '#6B7280'
                        }
                      />
                    )}
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: '500',
                    }}>
                    {label}
                  </Text>
                  <Text
                    style={{
                      color: '#9CA3AF',
                      fontSize: 12,
                      textTransform: 'capitalize',
                    }}>
                    {status}
                  </Text>
                </View>
              );
            })}
          </View>

          {resultMessage && (
            <Text
              testID="provider-test-result"
              style={{
                marginTop: 12,
                padding: 12,
                fontSize: 12,
                lineHeight: 18,
                backgroundColor: hasFailed
                  ? 'rgba(239, 68, 68, 0.16)'
                  : 'rgba(34, 197, 94, 0.12)',
                borderRadius: 12,
                color: hasFailed ? '#FCA5A5' : '#86EFAC',
              }}>
              {resultMessage}
            </Text>
          )}

          {isFinished && (
            <Pressable
              testID="close-provider-test-progress"
              onPress={onClose}
              style={{
                marginTop: 16,
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingVertical: 12,
                backgroundColor: primary,
                borderRadius: 14,
              }}>
              <Text
                style={{
                  color: '#08080F',
                  fontSize: 14,
                  fontWeight: '700',
                }}>
                Done
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default ProviderTestProgressDialog;