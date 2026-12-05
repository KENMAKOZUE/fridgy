import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

function SkeletonBlock({ width, height }: { width: DimensionValue; height: number }) {
  const theme = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.block, { width, height, opacity, backgroundColor: theme.skeleton }]}
    />
  );
}

// Заглушка экрана результатов: чипсы ингредиентов и карточки рецептов
export function ResultsSkeleton({ withChips = true }: { withChips?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.container} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {withChips && (
        <View style={styles.chips}>
          <SkeletonBlock width={72} height={34} />
          <SkeletonBlock width={96} height={34} />
          <SkeletonBlock width={60} height={34} />
          <SkeletonBlock width={84} height={34} />
        </View>
      )}
      {[0, 1, 2].map((key) => (
        <View
          key={key}
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
        >
          <SkeletonBlock width="70%" height={18} />
          <SkeletonBlock width="40%" height={14} />
          <SkeletonBlock width="90%" height={14} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  card: {
    padding: 18,
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  block: {
    borderRadius: 10,
  },
});
