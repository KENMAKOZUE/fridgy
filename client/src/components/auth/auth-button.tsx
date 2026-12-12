import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

export function AuthButton({ title, onPress, loading, disabled }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      // Во время загрузки текста нет (только спиннер), поэтому подпись задаём явно
      accessibilityLabel={title}
      accessibilityState={{ disabled: Boolean(loading || disabled), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: disabled ? theme.accentDisabled : theme.accent },
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  text: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#FFFFFF' },
});
