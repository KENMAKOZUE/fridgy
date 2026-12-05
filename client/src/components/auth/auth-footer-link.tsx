import { Link, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function AuthFooterLink({ text, link, href }: { text: string; link: string; href: Href }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.text, { color: theme.textSubtle }]}>{text} </Text>
      <Link href={href} replace style={[styles.link, { color: theme.link }]}>
        {link}
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
  text: { fontFamily: 'Manrope_400Regular', fontSize: 12 },
  link: { fontFamily: 'Manrope_600SemiBold', fontSize: 12 },
});
