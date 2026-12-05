import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from '@expo-google-fonts/manrope';
import type { ReactNode } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  title?: string;
  /** Голубой блок «AI-помощник» с подсказкой под заголовком */
  hint?: string;
  children?: ReactNode;
  /** Контент, прижатый к низу экрана (главная кнопка) */
  bottom?: ReactNode;
};

export function AuthLayout({ title, hint, children, bottom }: Props) {
  const theme = useTheme();
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.screen }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Image style={styles.logo} source={require('@/assets/img/logo.png')} />
          {!!title && <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>}
          {!!hint && (
            <View style={[styles.hint, { backgroundColor: theme.accentSurface }]}>
              <Text style={[styles.hintLabel, { color: theme.link }]}>AI-помощник</Text>
              <Text style={[styles.hintText, { color: theme.textMuted }]}>{hint}</Text>
            </View>
          )}
          <View style={styles.content}>{children}</View>
        </ScrollView>
        {!!bottom && <View style={styles.bottom}>{bottom}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
  logo: { width: 65, height: 52, marginLeft: 4 },
  title: {
    marginTop: 48,
    marginBottom: 40,
    textAlign: 'center',
    fontFamily: 'Manrope_700Bold',
    fontSize: 28,
    lineHeight: 36,
  },
  hint: {
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 12,
    marginBottom: 16,
  },
  hintLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
  },
  hintText: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  content: { gap: 12 },
  bottom: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 8 },
});
