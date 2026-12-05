import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DIFFICULTY_LABELS } from '@/components/recipes/recipe-card';
import { StateView } from '@/components/recipes/state-view';
import { useRecipes } from '@/context/recipes-context';
import { useSavedRecipes } from '@/context/saved-recipes-context';
import { useTheme } from '@/hooks/use-theme';

export default function RecipeDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { saved, isSaved, toggleSaved } = useSavedRecipes();
  const { recipes } = useRecipes();
  const recipe = [...recipes, ...saved].find((item) => item.id === id);
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) return null;

  // Рецепты живут только в памяти: после перезапуска приложения ссылка ведёт в пустоту
  if (!recipe) {
    return (
      <View style={styles.content}>
        <StateView
          icon="restaurant-outline"
          title="Рецепт не найден"
          text="Сфотографируйте продукты ещё раз, чтобы получить рецепты"
          actionLabel="К сканеру"
          onAction={() => router.navigate('/')}
        />
      </View>
    );
  }

  const favorite = isSaved(recipe.id);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {/* Открыт из вкладки «Сохранённое» — «назад» должен вести туда */}
      {from === 'saved' && (
        <Stack.Screen
          options={{
            headerLeft: () => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Назад"
                hitSlop={10}
                onPress={() => router.navigate('/explore')}
              >
                <Ionicons name="chevron-back" size={26} color={theme.textPrimary} />
              </Pressable>
            ),
          }}
        />
      )}
      <Text style={[styles.title, { color: theme.textPrimary }]}>{recipe.title}</Text>

      <View style={styles.meta}>
        <MetaItem icon="time-outline" text={`${recipe.time_minutes} мин`} />
        <MetaItem icon="speedometer-outline" text={DIFFICULTY_LABELS[recipe.difficulty]} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: favorite }}
        onPress={() => toggleSaved(recipe)}
        style={[styles.save, { borderColor: theme.accent }]}
      >
        <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={theme.accent} />
        <Text style={[styles.metaText, { color: theme.accent }]}>
          {favorite ? 'Убрать из сохранённых' : 'Сохранить рецепт'}
        </Text>
      </Pressable>

      <Section title="Есть у вас">
        {recipe.used_ingredients.map((name) => (
          <IngredientRow key={name} name={name} available />
        ))}
      </Section>

      {recipe.missing_ingredients.length > 0 && (
        <Section title="Нужно докупить">
          {recipe.missing_ingredients.map((name) => (
            <IngredientRow key={name} name={name} available={false} />
          ))}
        </Section>
      )}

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

function IngredientRow({ name, available }: { name: string; available: boolean }) {
  const theme = useTheme();
  const color = available ? theme.success : theme.warning;
  return (
    <View style={styles.ingredient}>
      <Ionicons name={available ? 'checkmark-circle' : 'cart-outline'} size={19} color={color} />
      <Text style={[styles.ingredientText, { color: theme.textPrimary }]}>{name}</Text>
    </View>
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
  save: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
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
