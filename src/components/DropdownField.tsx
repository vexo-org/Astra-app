import {
  DropdownMenuItem,
  ExposedDropdownMenu,
  ExposedDropdownMenuBox,
  HorizontalDivider,
  Host,
  RNHostView,
  Shape,
  Text as ComposeText,
  TextField,
} from '@expo/ui/jetpack-compose';
import { clip, fillMaxWidth, menuAnchor, Shapes } from '@expo/ui/jetpack-compose/modifiers';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/AppContext';

interface DropdownFieldProps<T extends string> {
  value: T;
  options: { label: string; value: T }[];
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  style?: ViewStyle;
}

export function DropdownField<T extends string>({
  value,
  options,
  onChange,
  placeholder = 'Select',
  disabled = false,
  style,
}: DropdownFieldProps<T>) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const selected = options.find((option) => option.value === value);
  const selectedLabel = selected?.label ?? placeholder;

  return (
    <View style={[{ width: '100%', minHeight: 56 }, style]}>
      <Host
        matchContents={{ vertical: true }}
        style={{ width: '100%', minHeight: 56, opacity: disabled ? 0.45 : 1 }}
        pointerEvents={disabled ? 'none' : 'auto'}>
        <ExposedDropdownMenuBox
          expanded={disabled ? false : expanded}
          onExpandedChange={(next) => !disabled && setExpanded(next)}>
          <TextField
            readOnly
            singleLine
            modifiers={[menuAnchor(), fillMaxWidth()]}
            shape={Shape.RoundedCorner({ cornerRadii: { topStart: 16, topEnd: 16, bottomStart: 16, bottomEnd: 16 } })}
            textStyle={{ fontSize: 14, color: colors.text }}
            colors={{
              focusedContainerColor: colors.surfaceContainerHighest,
              unfocusedContainerColor: colors.surfaceContainerHighest,
              focusedTextColor: colors.text,
              unfocusedTextColor: colors.text,
              focusedIndicatorColor: colors.border,
              unfocusedIndicatorColor: colors.border,
              focusedPlaceholderColor: colors.text,
              unfocusedPlaceholderColor: colors.text,
            }}>
            <TextField.Placeholder>
              <ComposeText color={colors.text} maxLines={1} overflow="ellipsis" softWrap={false}>
                {selectedLabel}
              </ComposeText>
            </TextField.Placeholder>
            <TextField.TrailingIcon>
              <RNHostView matchContents>
                <View style={styles.trailing}>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.text} />
                </View>
              </RNHostView>
            </TextField.TrailingIcon>
          </TextField>
          <ExposedDropdownMenu
            expanded={expanded}
            containerColor={colors.surfaceContainerHigh}
            modifiers={[clip(Shapes.RoundedCorner(16))]}
            onDismissRequest={() => setExpanded(false)}>
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <React.Fragment key={option.value}>
                  {index > 0 ? <HorizontalDivider thickness={StyleSheet.hairlineWidth} color={colors.border} /> : null}
                  <DropdownMenuItem
                    elementColors={{ textColor: isSelected ? colors.text : colors.textMuted }}
                    onClick={() => {
                      onChange(option.value);
                      setExpanded(false);
                    }}>
                    <DropdownMenuItem.Text>
                      <ComposeText
                        color={isSelected ? colors.text : colors.textMuted}
                        style={{ fontWeight: isSelected ? '700' : '400' }}>
                        {option.label}
                      </ComposeText>
                    </DropdownMenuItem.Text>
                  </DropdownMenuItem>
                </React.Fragment>
              );
            })}
          </ExposedDropdownMenu>
        </ExposedDropdownMenuBox>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  trailing: { alignItems: 'center', height: 24, justifyContent: 'center', width: 24 },
});