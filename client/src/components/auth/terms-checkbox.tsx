import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = { checked: boolean; onToggle: () => void; error?: string };

export function TermsCheckbox({ checked, onToggle, error }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onToggle}
        style={styles.row}
        hitSlop={6}
        accessibilityRole="checkbox"
        accessibilityLabel="Я принимаю условия и политику конфиденциальности"
        accessibilityState={{ checked }}
        accessibilityHint={error}
      >
        <View
          style={[
            styles.box,
            {
              backgroundColor: checked ? theme.accent : theme.card,
              borderColor: error ? theme.error : checked ? theme.accent : theme.inputBorder,
            },
          ]}
        >
          {checked && <Ionicons name="checkmark" size={13} color="#fff" />}
        </View>
        <Text style={[styles.text, { color: theme.textSubtle }]}>
          Я принимаю <Text style={{ color: theme.link }}>условия</Text> и{' '}
          <Text style={{ color: theme.link }}>политику конфиденциальности</Text>
        </Text>
      </Pressable>
      {!!error && (
        <Text style={[styles.error, { color: theme.error }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2 },
  box: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, fontFamily: 'Manrope_400Regular', fontSize: 11, lineHeight: 15 },
  error: { fontFamily: 'Manrope_400Regular', fontSize: 11 },
});
