import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { StateView } from '@/components/recipes/state-view';
import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';

export default function RecipePreviewScreen() {
  const theme = useTheme();
  // Защита от двойного нажатия: второй тап не откроет тот же экран ещё раз
  const router = useGuardedRouter();
  const navigation = useNavigation();
  const { uri } = useLocalSearchParams<{ uri?: string }>();
  const [fontsLoaded] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold });

  // Новое фото начинает сценарий заново: убираем из стека экраны прошлого фото,
  // чтобы «назад» не уводил к старым результатам
  useEffect(() => {
    const state = navigation.getState();
    if (state && state.index > 0) {
      navigation.reset({
        index: 0,
        routes: [state.routes[state.index]],
      } as Parameters<typeof navigation.reset>[0]);
    }
  }, [navigation, uri]);

  if (!fontsLoaded) return null;

  if (!uri) {
    return (
      <View style={styles.container}>
        <StateView
          icon="image-outline"
          title="Фото не выбрано"
          actionLabel="Выбрать фото"
          onAction={() => router.navigate('/')}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Image
        source={{ uri }}
        style={[styles.photo, { backgroundColor: theme.skeleton }]}
        resizeMode="cover"
        accessibilityLabel="Выбранное фото"
      />

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/recipes/results', params: { uri } })}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: theme.accent },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="sparkles-outline" size={20} color="#FFFFFF" />
          <Text style={styles.primaryLabel}>Найти рецепты</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/')}
          style={({ pressed }) => [
            styles.action,
            styles.secondary,
            { backgroundColor: theme.card, borderColor: theme.cardBorder },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="camera-outline" size={20} color={theme.textPrimary} />
          <Text style={[styles.secondaryLabel, { color: theme.textPrimary }]}>
            Выбрать другое фото
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    // Над плавающим таб-баром (66 высотой, 12 от низа)
    paddingBottom: 96,
  },
  photo: {
    flex: 1,
    borderRadius: 26,
  },
  actions: {
    marginTop: 20,
    gap: 12,
  },
  action: {
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  secondary: {
    borderWidth: 1,
  },
  primaryLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  secondaryLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 15,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.7,
  },
});
