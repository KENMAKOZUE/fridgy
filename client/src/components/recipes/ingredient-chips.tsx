import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  ingredients: string[];
  onChange: (ingredients: string[]) => void;
  disabled?: boolean;
};

const MAX_INGREDIENTS = 30;

// Распознанные продукты: удалить лишнее крестиком, добавить пропущенное через поле ввода
export function IngredientChips({ ingredients, onChange, disabled }: Props) {
  const theme = useTheme();
  const [draft, setDraft] = useState('');

  const add = () => {
    const name = draft.trim();
    setDraft('');
    if (!name || ingredients.length >= MAX_INGREDIENTS) return;
    if (ingredients.some((item) => item.toLowerCase() === name.toLowerCase())) return;
    onChange([...ingredients, name]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.chips}>
        {/* Ключ с индексом: сервер может вернуть одинаковые названия, а ключи должны быть уникальны */}
        {ingredients.map((name, index) => (
          <View
            key={`${index}-${name}`}
            style={[styles.chip, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
          >
            <Text style={[styles.chipLabel, { color: theme.textPrimary }]}>{name}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Убрать ${name}`}
              hitSlop={8}
              disabled={disabled}
              // Удаляем именно эту плашку (по индексу), а не все с таким же названием
              onPress={() => onChange(ingredients.filter((_, i) => i !== index))}
            >
              <Ionicons name="close" size={16} color={theme.textMuted} />
            </Pressable>
          </View>
        ))}
      </View>

      <View style={[styles.inputRow, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          editable={!disabled}
          placeholder="Добавить продукт"
          accessibilityLabel="Добавить продукт"
          placeholderTextColor={theme.textMuted}
          returnKeyType="done"
          maxLength={60}
          style={[styles.input, { color: theme.textPrimary }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Добавить продукт"
          disabled={disabled || !draft.trim()}
          onPress={add}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: theme.accent },
            (pressed || disabled || !draft.trim()) && styles.pressed,
          ]}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingLeft: 13,
    paddingRight: 10,
    borderRadius: 100,
    borderWidth: 1,
  },
  chipLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 5,
    height: 48,
  },
  input: {
    flex: 1,
    fontFamily: 'Manrope_400Regular',
    fontSize: 15,
  },
  addButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
