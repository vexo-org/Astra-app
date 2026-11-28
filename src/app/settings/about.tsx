import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/AppContext';
import { AppScreen } from '../../components/common/AppScreen';
import { SettingsGroup } from '../../components/SettingsGroup';
import { M3_TYPE } from '../../theme';

export default function AboutSettings() {
  const { colors } = useTheme();
  return (
    <AppScreen>
      <SettingsGroup title="About">
        <View style={styles.block}>
          <Text style={[M3_TYPE.titleMedium, { color: colors.text }]}>ASTRA</Text>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted, marginTop: 2 }]}>
            Independent media player and library · v{Constants.expoConfig?.version ?? '1.0.0'}
          </Text>
          <Text style={[M3_TYPE.bodyMedium, { color: colors.textMuted, marginTop: 12, lineHeight: 19 }]}>
            ASTRA is an independent implementation. It does not include or redistribute third-party provider modules. Use
            only media you own or have permission to access.
          </Text>
        </View>
      </SettingsGroup>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  block: { padding: 12 },
});