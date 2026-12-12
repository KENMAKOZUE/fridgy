import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = { kind: 'mail' | 'success'; title: string; text: string };

// Экраны «Проверьте почту!» и «Пароль обновлён!»
export function StatusView({ kind, title, text }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      {kind === 'mail' ? (
        <Ionicons name="mail-outline" size={168} color={theme.link} />
      ) : (
        <Ionicons name="checkmark-circle-outline" size={168} color={theme.success} />
      )}
      <Text style={[styles.title, { color: theme.textPrimary }]} accessibilityRole="header">
        {title}
      </Text>
      <Text style={[styles.text, { color: theme.textSubtle }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', marginTop: 60, gap: 8 },
  title: {
    marginTop: 24,
    fontFamily: 'Manrope_700Bold',
    fontSize: 24,
    textAlign: 'center',
  },
  text: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});
