import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';

interface ProviderIconProps {
  uri?: string;
  name: string;
  size?: number;
  background?: string;
  color: string;
}

const ProviderIcon = ({
  uri,
  name,
  size = 32,
  background = 'rgba(255,255,255,0.12)',
  color,
}: ProviderIconProps) => {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = Boolean(uri) && failedUri !== uri;

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: showImage ? 'transparent' : background,
        borderRadius: Math.round(size * 0.3),
        height: size,
        justifyContent: 'center',
        overflow: 'hidden',
        width: size,
      }}>
      {showImage ? (
        <Image
          source={{ uri }}
          style={{ height: '100%', width: '100%' }}
          resizeMode="cover"
          resizeMethod="resize"
          onError={() => setFailedUri(uri ?? null)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text
          style={{
            color,
            fontSize: Math.round(size * 0.45),
            fontWeight: '700',
          }}>
          {(name.trim()[0] || '?').toUpperCase()}
        </Text>
      )}
    </View>
  );
};

export default ProviderIcon;