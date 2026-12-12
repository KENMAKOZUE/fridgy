import { type Href } from 'expo-router';
import { View, Text, StyleSheet, Image, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import {
  useFonts,
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold
} from '@expo-google-fonts/manrope';
import { useAuth } from '@/context/auth-context';
import {
  userRoundIcon,
  saladIcon,
  historyIcon,
  bellIcon,
  headphonesIcon,
  chevronRightIcon,
  logOutIcon,
} from '@/constants/profile-icons';
import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';

// Экраны стека: PersonalData, NutritionSettings, History, Notifications, Support
const settings: { id: string; label: string; icon: string; href: Href }[] = [
  { id: 'personal', label: 'Личные данные', icon: userRoundIcon, href: '/profile/personal-data' },
  { id: 'nutrition', label: 'Настройки питания', icon: saladIcon, href: '/profile/nutrition-settings' },
  { id: 'history', label: 'История сканирований', icon: historyIcon, href: '/profile/history' },
  { id: 'notifications', label: 'Уведомления', icon: bellIcon, href: '/profile/notifications' },
  { id: 'support', label: 'Служба поддержки', icon: headphonesIcon, href: '/profile/support' },
];

export default function ProfileMain() {
  const theme = useTheme();
  // Защита от двойного нажатия: второй тап не откроет тот же экран ещё раз
  const router = useGuardedRouter();
  const { user, signOut } = useAuth();
  let [fontsLoaded] = useFonts({
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.screen }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Image style={styles.logo} source={require("@/assets/img/logo.png")}/>

        <View style={[styles.info, { backgroundColor: theme.card }]}>
          <Image style={styles.avatar} source={require("@/assets/img/user.jpg")} />
          <View style={styles.identity}>
            <Text style={[styles.name, { color: theme.textPrimary }]}>{user?.displayName || user?.email?.split('@')[0] || 'user'}</Text>
            <Text style={[styles.email, { color: theme.textSubtle }]}>{user?.email ?? ''}</Text>
          </View>
        </View>

        <View style={styles.settings}>
          {settings.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => router.navigate(item.href)}
              style={({ pressed }) => [
                styles.settingCard,
                { backgroundColor: theme.card },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.settingIcon, { backgroundColor: theme.accentSurface }]}>
                <SvgXml xml={item.icon} color={theme.accent} />
              </View>
              <Text style={[styles.settingLabel, { color: theme.textPrimary }]}>{item.label}</Text>
              <SvgXml xml={chevronRightIcon} color={theme.textSubtle} />
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={signOut}
          accessibilityRole="button"
          accessibilityLabel="Выйти из аккаунта"
          style={({ pressed }) => [
            styles.logout,
            { backgroundColor: theme.dangerSurface },
            pressed && styles.pressed,
          ]}
        >
          <SvgXml xml={logOutIcon} color={theme.danger} />
          <Text style={[styles.logoutLabel, { color: theme.danger }]}>Выйти из аккаунта</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 10,
    // Над плавающим таб-баром
    paddingBottom: 110,
  },
  logo: {
    width: 65,
    height: 52,
    marginBottom: 7,
  },
  info: {
    borderRadius: 22,
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 26,
  },
  identity: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 24,
    lineHeight: 29,
  },
  email: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  settings: {
    marginTop: 32,
    gap: 12,
  },
  settingCard: {
    height: 64,
    borderRadius: 18,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 15,
    lineHeight: 20,
  },
  logout: {
    height: 61,
    marginTop: 26,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  logoutLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.7,
  },
});
