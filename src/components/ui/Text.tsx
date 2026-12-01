// Vega parity: the ported story UI uses `AppText` with a Material 3 `role`.
// Map the role to Astra's M3_TYPE styles and defer to react-native Text.
import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { M3_TYPE } from '../../theme';

export interface AppTextProps extends Omit<TextProps, 'role'> {
  role?: keyof typeof M3_TYPE | string;
}

const AppText = ({ role, style, children, ...rest }: AppTextProps) => (
  <RNText
    style={[role ? (M3_TYPE as Record<string, object>)[role] : undefined, style]}
    {...rest}>
    {children}
  </RNText>
);

export default AppText;