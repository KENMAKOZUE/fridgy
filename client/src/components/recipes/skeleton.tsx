import { useEffect, useState } from 'react';
import {
  Animated,
  StyleSheet,
  View,
  Text,
  Pressable,
  type DimensionValue,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';

const LOADING_STAGES = [
  'Загружаем фото…',
  'Ищем продукты…',
  'Подбираем рецепты…',
];

function SkeletonBlock({
  width,
  height,
}: {
  width: DimensionValue;
  height: number;
}) {
  const theme = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();

    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.block,
        {
          width,
          height,
          opacity,
          backgroundColor: theme.skeleton,
        },
      ]}
    />
  );
}

export function LoadingProgress({
  elapsedSeconds,
  onCancel,
}: {
  elapsedSeconds: number;
  onCancel: () => void;
}) {
  const theme = useTheme();

  const stage =
    elapsedSeconds < 3
      ? 0
      : elapsedSeconds < 12
        ? 1
        : 2;

  return (
    <View style={styles.progressContainer}>
      <Text
        accessibilityLiveRegion="polite"
        style={[
          styles.progressTitle,
          { color: theme.textPrimary },
        ]}
      >
        {LOADING_STAGES[stage]}
      </Text>

      <View style={styles.progressTrack}>
        {LOADING_STAGES.map((_, index) => (
          <View
            key={index}
            style={[
              styles.progressSegment,
              {
                backgroundColor:
                  index <= stage
                    ? theme.accent
                    : theme.skeleton,
              },
            ]}
          />
        ))}
      </View>

      <Text
        style={[
          styles.stageText,
          { color: theme.textMuted },
        ]}
      >
        Этап {stage + 1} из 3
      </Text>

      {elapsedSeconds >= 25 && (
        <View
          style={[
            styles.slowMessageContainer,
            { backgroundColor: theme.warningSurface },
          ]}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={[
              styles.slowMessage,
              { color: theme.warning },
            ]}
          >
            Это занимает дольше обычного…
          </Text>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={onCancel}
        style={({ pressed }) => [
          styles.cancelButton,
          {
            backgroundColor: theme.secondaryButton,
            borderColor: theme.cardBorder,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.cancelText,
            { color: theme.textPrimary },
          ]}
        >
          Отменить
        </Text>
      </Pressable>
    </View>
  );
}

export function ResultsSkeleton({
  withChips = true,
}: {
  withChips?: boolean;
}) {
  const theme = useTheme();

  return (
    <View
      style={styles.container}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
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
          style={[
            styles.card,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
            },
          ]}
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

  progressContainer: {
    gap: 12,
    paddingVertical: 12,
  },

  progressTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 18,
    textAlign: 'center',
  },

  progressTrack: {
    flexDirection: 'row',
    gap: 6,
  },

  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 6,
  },

  stageText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    textAlign: 'center',
  },

  slowMessageContainer: {
    padding: 12,
    borderRadius: 12,
  },

  slowMessage: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    textAlign: 'center',
  },

  cancelButton: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
  },
});