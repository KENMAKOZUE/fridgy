import { Image, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function AppSplash() {
  const theme = useTheme();

  return (
    <View
      accessibilityLabel="Fridgy"
      accessibilityState={{ busy: true }}
      style={[styles.screen, { backgroundColor: theme.screen }]}
    >
      <Image
        source={require('@/assets/img/logo.png')}
        resizeMode="contain"
        style={styles.logo}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 180,
    height: 135,
  },
});
