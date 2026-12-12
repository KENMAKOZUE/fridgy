import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Props = {
  icon: IconName;
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
  /**
   * 'error' — ошибка, экранный диктор сразу её объявит (role="alert").
   * 'info' (по умолчанию) — нейтральное сообщение («Рецептов пока нет»), без тревоги
   */
  tone?: 'info' | 'error';
};

// Пустой результат, ошибка или отсутствие сети: иконка, текст и необязательная кнопка
export function StateView({ icon, title, text, actionLabel, onAction, tone = 'info' }: Props) {
  const theme = useTheme();
  const isError = tone === 'error';
  return (
    <View
      style={styles.container}
      // Ошибку объявляем сразу; нейтральное сообщение — вежливо, не прерывая диктора
      accessibilityRole={isError ? 'alert' : undefined}
      accessibilityLiveRegion={isError ? 'assertive' : 'polite'}
    >
      <View
        style={[styles.icon, { backgroundColor: theme.accentSurface }]}
        // Иконка декоративная: диктор читает только текст
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons name={icon} size={30} color={theme.accent} />
      </View>
      <Text style={[styles.title, { color: theme.textPrimary }]} accessibilityRole="header">
        {title}
      </Text>
      {text ? <Text style={[styles.text, { color: theme.textMuted }]}>{text}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.accent },
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.buttonLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 12,
    gap: 10,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 17,
    lineHeight: 22,
    textAlign: 'center',
  },
  text: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  button: {
    marginTop: 10,
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.7,
  },
});
