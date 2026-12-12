import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Props = TextInputProps & {
  icon: IconName;
  error?: string;
  /** Показывает «глаз» для скрытия/показа пароля */
  password?: boolean;
};

export function AuthInput({ icon, error, password, style, ...props }: Props) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const [hidden, setHidden] = useState(true);
  const color = error ? theme.error : theme.textMuted;
  // Подпись для диктора: явная accessibilityLabel или текст плейсхолдера («Email», «Пароль»)
  const label = props.accessibilityLabel ?? props.placeholder;

  return (
    <View style={styles.field}>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: theme.card, borderColor: error ? theme.error : theme.inputBorder },
        ]}
      >
        <Ionicons
          name={icon}
          size={24}
          color={color}
          accessible={false}
          importantForAccessibility="no"
        />
        <TextInput
          {...props}
          accessibilityLabel={label}
          // Ошибку диктор прочитает вместе с полем
          accessibilityHint={error ?? props.accessibilityHint}
          aria-invalid={error ? true : undefined}
          style={[styles.input, { color: theme.textPrimary }, style]}
          placeholderTextColor={theme.textMuted}
          keyboardAppearance={scheme === 'dark' ? 'dark' : 'light'}
          secureTextEntry={password ? hidden : props.secureTextEntry}
          autoCapitalize={props.autoCapitalize ?? 'none'}
          autoCorrect={false}
        />
        {password && (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Показать пароль' : 'Скрыть пароль'}
          >
            <Ionicons
              name={hidden ? 'eye-off-outline' : 'eye-outline'}
              size={24}
              color={color}
            />
          </Pressable>
        )}
      </View>
      {!!error && (
        <Text style={[styles.error, { color: theme.error }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 50,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
  },
  error: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 11,
  },
});
