import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  heading: string;
  description: string;
};

// Заготовка детального экрана профиля; заголовок и кнопка «Назад» — в хедере Stack
export function ProfileDetail({ heading, description }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>{heading}</Text>
        <Text style={[styles.description, { color: theme.textMuted }]}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  card: {
    borderRadius: 22,
    padding: 20,
    gap: 8,
  },
  heading: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 20,
  },
  description: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
});
