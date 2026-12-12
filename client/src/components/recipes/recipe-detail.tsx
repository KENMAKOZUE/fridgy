import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Recipe } from '@/api/recipes.types';
import { DIFFICULTY_LABELS } from '@/components/recipes/recipe-card';
import { useSavedRecipes } from '@/context/saved-recipes-context';
import { useTheme } from '@/hooks/use-theme';

// Содержимое экрана рецепта: общий для сценария сканирования (/recipes/[id]) и сохранённых (/saved/[id])
export function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const theme = useTheme();

  const [checkedIngredients, setCheckedIngredients] = useState<string[]>(
    recipe.used_ingredients,
  );

  const toggleIngredient = (name: string) => {
    setCheckedIngredients((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name],
    );
  };

  const copyShoppingList = async () => {
    const shoppingList = [...recipe.used_ingredients, ...recipe.missing_ingredients]
      .filter((name) => !checkedIngredients.includes(name));

    await Clipboard.setStringAsync(shoppingList.join('\n'));
  };
  const { isSaved, toggle } = useSavedRecipes();
  const favorite = isSaved(recipe.id);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{recipe.title}</Text>

      <View style={styles.meta}>
        <MetaItem icon="time-outline" text={`${recipe.time_minutes} мин`} />
        <MetaItem icon="speedometer-outline" text={DIFFICULTY_LABELS[recipe.difficulty]} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: favorite }}
        onPress={() => toggle(recipe)}
        style={({ pressed }) => [
          styles.save,
          { borderColor: theme.accent },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={theme.accent} />
        <Text style={[styles.metaText, { color: theme.accent }]}>
          {favorite ? 'Убрать из сохранённых' : 'Сохранить рецепт'}
        </Text>
      </Pressable>

      <Section title="Ингредиенты">
        {[...recipe.used_ingredients, ...recipe.missing_ingredients].map((name, index) => {
          const available = checkedIngredients.includes(name);

          return (
            <IngredientRow
              key={`${index}-${name}`}
              name={name}
              available={available}
              onPress={() => toggleIngredient(name)}
            />
          );
        })}
      </Section>

      <Pressable
        accessibilityRole="button"
        onPress={copyShoppingList}
        style={[styles.copyButton, { borderColor: theme.accent }]}
      >
        <Ionicons name="copy-outline" size={18} color={theme.accent} />
        <Text style={[styles.copyButtonText, { color: theme.accent }]}>
          Скопировать список покупок
        </Text>
      </Pressable>

      <Section title="Приготовление">
        {recipe.steps.map((step, index) => (
          <View key={index} style={styles.step}>
            <View style={[styles.stepNumber, { backgroundColor: theme.accentSurface }]}>
              <Text style={[styles.stepNumberText, { color: theme.accent }]}>{index + 1}</Text>
            </View>
            <Text style={[styles.stepText, { color: theme.textPrimary }]}>{step}</Text>
          </View>
        ))}
      </Section>
    </ScrollView>
  );
}

function MetaItem({
  icon,
  text,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  text: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.metaItem, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <Ionicons name={icon} size={17} color={theme.accent} />
      <Text style={[styles.metaText, { color: theme.textPrimary }]}>{text}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>{title}</Text>
      <View style={[styles.sectionBody, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
        {children}
      </View>
    </View>
  );
}

function IngredientRow({
  name,
  available,
  onPress,
}: {
  name: string;
  available: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = available ? theme.success : theme.warning;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: available }}
      accessibilityLabel={`${name}: ${available ? 'есть у вас' : 'докупить'}`}
      onPress={onPress}
      style={styles.ingredient}
    >
      <Ionicons
        name={available ? 'checkmark-circle' : 'cart-outline'}
        size={19}
        color={color}
      />
      <Text style={[styles.ingredientText, { color: theme.textPrimary }]}>
        {name}
      </Text>
      <Text style={{ color, fontSize: 13 }}>
        {available ? 'Есть у вас' : 'Докупить'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    // Над плавающим таб-баром
    paddingBottom: 110,
    gap: 18,
  },
  title: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 24,
    lineHeight: 30,
  },
  meta: {
    flexDirection: 'row',
    gap: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 100,
    borderWidth: 1,
  },
  metaText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
  },
  save: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  copyButton: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  copyButtonText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
  },
  pressed: {
    opacity: 0.7,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
  },
  sectionBody: {
    padding: 16,
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  ingredient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ingredientText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 15,
    lineHeight: 20,
  },
  step: {
    flexDirection: 'row',
    gap: 12,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
  },
  stepText: {
    flex: 1,
    fontFamily: 'Manrope_400Regular',
    fontSize: 15,
    lineHeight: 22,
  },
});
