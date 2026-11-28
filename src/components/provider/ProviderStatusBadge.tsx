import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import LoadingIndicator from '../ui/LoadingIndicator';
import { Text, View } from 'react-native';

export type ProviderTestStatus = 'untested' | 'testing' | 'working' | 'failed';

export const ProviderStatusBadge = ({
  status,
  itemKey,
}: {
  status: ProviderTestStatus;
  itemKey: string;
}) => {
  if (status === 'testing') {
    return (
      <View
        testID={`provider-status-${itemKey}-testing`}
        style={{
          height: 28,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 10,
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          borderRadius: 14,
        }}>
        <LoadingIndicator size={20} color="#E0E0E0" />
        <Text
          style={{
            marginLeft: 6,
            fontSize: 11,
            fontWeight: '600',
            color: '#E0E0E0',
          }}>
          Testing
        </Text>
      </View>
    );
  }

  const failed = status === 'failed';
  const working = status === 'working';
  const label = failed ? 'Failed' : working ? 'Working' : 'Not tested';
  const icon = failed ? 'close-circle' : working ? 'check-circle' : 'circle';
  const bg = failed
    ? 'rgba(239, 68, 68, 0.2)'
    : working
      ? 'rgba(34, 197, 94, 0.2)'
      : 'rgba(255, 255, 255, 0.08)';
  const fg = failed ? '#F87171' : working ? '#4ADE80' : '#9CA3AF';

  return (
    <View
      testID={`provider-status-${itemKey}-${status}`}
      style={{
        height: 28,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        backgroundColor: bg,
        borderRadius: 14,
      }}>
      <MaterialCommunityIcons
        name={icon}
        size={status === 'untested' ? 8 : 13}
        color={fg}
      />
      <Text
        style={{
          marginLeft: 6,
          fontSize: 11,
          fontWeight: '600',
          color: fg,
        }}>
        {label}
      </Text>
    </View>
  );
};

export const MetadataChip = ({
  icon,
  label,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
}) => (
  <View
    style={{
      marginRight: 6,
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 4,
      backgroundColor: 'rgba(255, 255, 255, 0.06)',
      borderRadius: 8,
    }}>
    <MaterialCommunityIcons name={icon} size={12} color="#9CA3AF" />
    <Text
      style={{
        marginLeft: 4,
        fontSize: 11,
        textTransform: 'capitalize',
        color: '#9CA3AF',
      }}
      numberOfLines={1}>
      {label}
    </Text>
  </View>
);