import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

const FILTERS = ['До 20 мин', '≤ 500 ккал', 'Веган'];

export function FilterChips() {
  const theme = useTheme();
  const [filter, setFilter] = useState(0);

  return (
    <View style={styles.filters}>
      <Text style={[styles.heading, { color: theme.textPrimary }]}>Под тебя сегодня</Text>
      <View style={styles.row}>
        {FILTERS.map((label, index) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === index }}
            onPress={() => setFilter(index)}
            style={[styles.item, { backgroundColor: filter === index ? theme.accent : theme.card }]}
          >
            <Text style={{ color: filter === index ? '#FFFFFF' : theme.textPrimary }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { marginTop: 24, gap: 12 },
  heading: { fontFamily: 'Manrope_600SemiBold', fontSize: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  item: { width: '31%', borderRadius: 18, alignItems: 'center', padding: 10 },
});
