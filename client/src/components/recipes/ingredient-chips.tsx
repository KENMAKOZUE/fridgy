import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import {
  cleanName,
  MAX_INGREDIENT_LENGTH,
  MAX_INGREDIENTS,
  suggestIngredients,
  toItems,
  validateNewIngredient,
} from '@/lib/ingredients';

type Props = {
  ingredients: string[];
  onChange: (ingredients: string[]) => void;
  // Ключи продуктов (compareKey), в которых AI не уверен и которые ещё не подтвердили
  uncertain: Set<string>;
  onConfirm: (name: string) => void;
  // Распознанные названия: источник подсказок, даже если продукт уже удалили из списка
  recognizedNames: string[];
  disabled?: boolean;
};

// Распознанные продукты: сомнительные подтвердить нажатием, лишнее убрать крестиком,
// пропущенное добавить через поле ввода с подсказками
export function IngredientChips({
  ingredients,
  onChange,
  uncertain,
  onConfirm,
  recognizedNames,
  disabled,
}: Props) {
  const theme = useTheme();
  const items = toItems(ingredients, uncertain);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isFull = items.length >= MAX_INGREDIENTS;
  const hasUncertain = items.some((item) => item.uncertain);
  const suggestions = disabled ? [] : suggestIngredients(draft, ingredients, recognizedNames);
  // Предупреждаем заранее, до нажатия «добавить»
  const tooLong = draft.trim().length > MAX_INGREDIENT_LENGTH;

  const add = (name: string) => {
    const problem = validateNewIngredient(name, ingredients);
    if (problem) {
      // Текст не стираем: пользователь может его исправить
      setError(problem);
      return;
    }
    onChange([...ingredients, cleanName(name)]);
    setDraft('');
    setError(null);
  };

  // Удаляем именно эту плашку (по id), а не все с таким же названием
  const remove = (id: string) => {
    onChange(items.filter((item) => item.id !== id).map((item) => item.name));
    setError(null);
  };

  const changeDraft = (text: string) => {
    setDraft(text);
    if (error) setError(null);
  };

  const message =
    error ??
    (tooLong
      ? `Название слишком длинное: ${draft.trim().length} из ${MAX_INGREDIENT_LENGTH} символов`
      : isFull
        ? `В списке ${MAX_INGREDIENTS} продуктов — это максимум. Уберите лишнее, чтобы добавить новое`
        : null);

  return (
    <View style={styles.container}>
      <View style={styles.chips}>
        {items.map((item) =>
          item.uncertain ? (
            <View
              key={item.id}
              style={[styles.chip, styles.uncertainChip, { borderColor: theme.textSubtle }]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, распознано неуверенно`}
                accessibilityHint="Нажмите, чтобы подтвердить, что продукт у вас есть"
                disabled={disabled}
                onPress={() => onConfirm(item.name)}
                style={styles.chipBody}
              >
                <View style={[styles.questionBadge, { borderColor: theme.textMuted }]}>
                  <Text style={[styles.questionMark, { color: theme.textMuted }]}>?</Text>
                </View>
                <Text style={[styles.chipLabel, { color: theme.textMuted }]}>{item.name}</Text>
              </Pressable>
              <RemoveButton name={item.name} disabled={disabled} onPress={() => remove(item.id)} />
            </View>
          ) : (
            <View
              key={item.id}
              style={[styles.chip, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            >
              <Text style={[styles.chipLabel, { color: theme.textPrimary }]}>{item.name}</Text>
              <RemoveButton name={item.name} disabled={disabled} onPress={() => remove(item.id)} />
            </View>
          )
        )}
      </View>

      {hasUncertain ? (
        <View style={styles.hint}>
          <Ionicons name="help-circle-outline" size={16} color={theme.textMuted} />
          <Text style={[styles.hintText, { color: theme.textMuted }]}>
            Проверьте, есть ли это у вас: нажмите на продукт, чтобы подтвердить, или × — чтобы убрать
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: theme.card,
            borderColor: message && !isFull ? theme.error : theme.cardBorder,
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={changeDraft}
          onSubmitEditing={() => add(draft)}
          editable={!disabled && !isFull}
          placeholder={isFull ? 'Список заполнен' : 'Добавить продукт'}
          accessibilityLabel="Добавить продукт"
          placeholderTextColor={theme.textMuted}
          returnKeyType="done"
          // Без жёсткого maxLength: иначе текст молча обрезается и пользователь не видит причину
          submitBehavior="submit"
          autoCorrect={false}
          style={[styles.input, { color: theme.textPrimary }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Добавить продукт"
          disabled={disabled || isFull || !draft.trim()}
          onPress={() => add(draft)}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: theme.accent },
            (pressed || disabled || isFull || !draft.trim()) && styles.pressed,
          ]}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {suggestions.length > 0 ? (
        <View style={styles.suggestions} accessibilityLabel="Подсказки">
          {suggestions.map((name) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`Добавить ${name}`}
              onPress={() => add(name)}
              style={({ pressed }) => [
                styles.suggestion,
                { backgroundColor: theme.accentSurface },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="add" size={14} color={theme.accent} />
              <Text style={[styles.suggestionLabel, { color: theme.accent }]}>{name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: isFull && !error ? theme.textMuted : theme.error }]}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

function RemoveButton({
  name,
  disabled,
  onPress,
}: {
  name: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Убрать ${name}`}
      hitSlop={8}
      disabled={disabled}
      onPress={onPress}
    >
      <Ionicons name="close" size={16} color={theme.textMuted} />
    </Pressable>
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
  // Сомнительный продукт: прозрачный фон и пунктирная рамка
  uncertainChip: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    paddingLeft: 8,
  },
  chipBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  questionBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionMark: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    lineHeight: 14,
  },
  chipLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  hintText: {
    flex: 1,
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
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
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -4,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 100,
  },
  suggestionLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
  },
  message: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
    marginTop: -4,
  },
  pressed: {
    opacity: 0.6,
  },
});
