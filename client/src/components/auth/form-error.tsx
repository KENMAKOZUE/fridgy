import { StyleSheet, Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

// Ошибка от сервера (неверный пароль, email занят, нет сети)
export function FormError({ message }: { message: string | null }) {
  const theme = useTheme();
  if (!message) return null;
  return <Text style={[styles.text, { color: theme.error }]}>{message}</Text>;
}

const styles = StyleSheet.create({
  text: { fontFamily: 'Manrope_400Regular', fontSize: 11, textAlign: 'center' },
});
