import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useIsOnline } from '@/hooks/use-is-online';
import { useTheme } from '@/hooks/use-theme';

export function OfflineBanner() {
  const theme = useTheme();
  const isOnline = useIsOnline();
  if (isOnline) return null;

  return (
    <View
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: theme.warningSurface }]}
    >
      <Ionicons name="cloud-offline-outline" size={18} color={theme.warning} />
      <Text style={[styles.text, { color: theme.warning }]}>
        Нет подключения к интернету. Запрос отправится, когда сеть появится
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  text: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
});
