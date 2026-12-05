import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Image,
  ImageBackground,
  Pressable,
  Alert,
  Linking,
  ActivityIndicator,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';

import { FilterChips } from '@/components/filter-chips';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

// Reads an option of a config plugin from app.json, e.g. the expo-camera permission text
function getPluginOption(plugin: string, option: string): string | undefined {
  const entry = Constants.expoConfig?.plugins?.find(
    (item) => Array.isArray(item) && item[0] === plugin
  );
  return Array.isArray(entry) ? entry[1]?.[option] : undefined;
}

const IDEAS = [
  { emoji: '🍝', title: 'Паста с овощами', info: '15 мин · 420 ккал' },
  { emoji: '🥗', title: 'Греческий салат', info: '20 мин · 380 ккал' },
];

type ScanPhase = 'idle' | 'camera' | 'capturing' | 'success' | 'preview';

const CAMERA_PERMISSION_TEXT =
  getPluginOption('expo-camera', 'cameraPermission') ?? 'Камера нужна, чтобы сканировать продукты';
const GALLERY_PERMISSION_TEXT =
  getPluginOption('expo-image-picker', 'photosPermission') ?? 'Доступ к галерее нужен, чтобы выбрать фото';

export default function HomeScreen() {
  const theme = useTheme();
  const scheme = useColorScheme();
  const router = useRouter();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [phase, setPhase] = useState<ScanPhase>('idle');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const pickerBusy = useRef(false);

  let [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  const scanDisabled = isPicking || phase === 'capturing' || (phase === 'camera' && !cameraReady);
  const galleryDisabled = isPicking || phase === 'capturing';

  const pickGalleryPhoto = async () => {
    if (pickerBusy.current || phase === 'capturing') return;
    pickerBusy.current = true;
    setIsPicking(true);
    setGalleryError(null);

    try {
      // On web the picker must open directly from the user's button press.
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            'Нет доступа к галерее',
            GALLERY_PERMISSION_TEXT,
            permission.canAskAgain
              ? [{ text: 'OK' }]
              : [
                  { text: 'Отмена', style: 'cancel' },
                  {
                    text: 'Открыть настройки',
                    onPress: () => Linking.openSettings().catch(() => {
                      setGalleryError('Не удалось открыть настройки. Разрешите доступ к фото в настройках приложения.');
                    }),
                  },
                ]
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
        quality: 0.7,
      });
      if (result.canceled) return;

      const photo = result.assets?.[0];
      if (!photo?.uri) throw new Error('No image returned');
      setImageUri(photo.uri);
      setCameraReady(false);
      setPhase('preview');
      openPreview(photo.uri);
    } catch {
      setGalleryError('Не удалось выбрать фото. Попробуйте ещё раз.');
    } finally {
      pickerBusy.current = false;
      setIsPicking(false);
    }
  };

  // Preview -> Results -> Recipe detail (src/app/recipes)
  const openPreview = (uri: string) => {
    router.push({ pathname: '/recipes/preview', params: { uri } });
  };

  const openCamera = () => {
    setCameraReady(false);
    setPhase('camera');
  };

  const takeScan = async () => {
    if (!cameraRef.current || !cameraReady) {
      return;
    }

    setPhase('capturing');
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) throw new Error('No photo returned');
      setImageUri(photo.uri);
      setPhase('success');
      openPreview(photo.uri);
    } catch {
      setPhase('camera');
      Alert.alert('Не удалось сделать снимок', 'Попробуйте ещё раз');
    }
  };

  const handleScan = async () => {
    if (pickerBusy.current) return;
    if (phase === 'camera') {
      await takeScan();
      return;
    }

    // The simulator has no camera, expo-camera returns a generated photo there instead
    if (cameraPermission?.granted || !Device.isDevice) {
      openCamera();
      return;
    }

    let granted = false;
    let canAskAgain = true;
    try {
      // The system dialog shows the cameraPermission text from the expo-camera plugin
      ({ granted, canAskAgain } = await requestCameraPermission());
    } catch (error) {
      Alert.alert('Не удалось открыть камеру', error instanceof Error ? error.message : undefined);
      return;
    }

    if (granted) {
      openCamera();
      return;
    }

    Alert.alert(
      'Нет доступа к камере',
      CAMERA_PERMISSION_TEXT,
      canAskAgain
        ? [{ text: 'OK' }]
        : [
            { text: 'Отмена', style: 'cancel' },
            { text: 'Открыть настройки', onPress: () => Linking.openSettings() },
          ]
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.screen }]}>
      <StatusBar
        hidden={false}
        barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'}
      />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Image style={styles.logo} source={require('@/assets/img/logo.png')} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Фонарик"
            style={({ pressed }) => [
              styles.flashlight,
              { backgroundColor: theme.iconButton, borderColor: theme.iconButtonBorder },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="flashlight-outline" size={21} color={theme.icon} />
          </Pressable>
        </View>

        <Text style={[styles.heading, { color: theme.textPrimary }]}>Что приготовим сегодня?</Text>

        <View style={[styles.hint, { backgroundColor: theme.accentSurface }]}>
          <View style={styles.hintLabelRow}>
            <Ionicons name="sparkles-outline" size={16} color={theme.accent} />
            <Text style={[styles.hintLabel, { color: theme.accent }]}>AI-подсказка</Text>
          </View>
          <Text style={[styles.hintText, { color: theme.textPrimary }]}>
            Сфотографируй полки целиком, так Fridgy точнее распознает продукты
          </Text>
        </View>

        <ImageBackground
          style={styles.viewfinder}
          source={imageUri ? { uri: imageUri } : require('@/assets/img/camera-bg.jpg')}
          resizeMode="cover"
        >
          {(phase === 'camera' || phase === 'capturing') && (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              onCameraReady={() => setCameraReady(true)}
            />
          )}
          <LinearGradient
            style={StyleSheet.absoluteFill}
            colors={['rgba(11, 37, 53, 0)', 'rgba(11, 37, 53, 0)', 'rgba(11, 37, 53, 0.65)']}
            locations={[0, 0.6, 1]}
          />
          {phase === 'success' ? (
            <View style={styles.success}>
              <View style={[styles.successIcon, { backgroundColor: theme.accent }]}>
                <Ionicons name="checkmark" size={34} color="#FFFFFF" />
              </View>
              <Text style={styles.successText}>Снимок сделан</Text>
            </View>
          ) : (
            <View style={styles.instruction}>
              <Text style={styles.instructionText}>
                {phase === 'preview' ? 'Фото из галереи выбрано' : 'Поместите продукты в кадр'}
              </Text>
            </View>
          )}
        </ImageBackground>

        <View style={styles.actions}>
          {galleryError && (
            <Text accessibilityRole="alert" style={[styles.galleryError, { color: theme.textPrimary }]}>
              {galleryError}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={handleScan}
            disabled={scanDisabled}
            style={({ pressed }) => [
              styles.action,
              { backgroundColor: theme.accent },
              (pressed || scanDisabled) && styles.pressed,
            ]}
          >
            {phase === 'capturing' ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Ionicons
                name={phase === 'camera' || phase === 'preview' ? 'camera-outline' : 'scan-outline'}
                size={21}
                color="#FFFFFF"
              />
            )}
            <Text style={styles.scanLabel}>
              {phase === 'camera' || phase === 'capturing'
                ? 'Сделать снимок'
                : phase === 'preview'
                  ? 'Сделать новое фото'
                  : phase === 'success'
                    ? 'Сканировать снова'
                    : 'Сканировать продукты'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Загрузить из галереи"
            accessibilityState={{ disabled: galleryDisabled, busy: isPicking }}
            onPress={pickGalleryPhoto}
            disabled={galleryDisabled}
            style={({ pressed }) => [
              styles.action,
              styles.upload,
              { backgroundColor: theme.card, borderColor: theme.cardBorder },
              (pressed || galleryDisabled) && styles.pressed,
            ]}
          >
            {isPicking ? (
              <ActivityIndicator color={theme.accent} />
            ) : (
              <Image
                style={styles.thumbnail}
                source={imageUri ? { uri: imageUri } : require('@/assets/img/camera-bg.jpg')}
              />
            )}
            <Text style={[styles.uploadLabel, { color: theme.textPrimary }]}>
              {isPicking ? 'Открываем галерею...' : 'Загрузить из галереи'}
            </Text>
          </Pressable>
        </View>

        <FilterChips />

        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Быстрые идеи</Text>
        <View style={styles.ideas}>
          {IDEAS.map((idea) => (
            <View key={idea.title} style={[styles.idea, { backgroundColor: theme.card }]}>
              <Text>{idea.emoji}</Text>
              <Text style={[styles.ideaTitle, { color: theme.textPrimary }]}>{idea.title}</Text>
              <Text style={[styles.ideaDesc, { color: theme.textMuted }]}>{idea.info}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  heading: {
    marginTop: 16,
    fontFamily: 'Manrope_700Bold',
    fontSize: 24,
    lineHeight: 30,
  },
  sectionTitle: {
    marginTop: 24,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 16,
  },
  ideas: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 12,
  },
  idea: {
    flex: 1,
    padding: 12,
    borderRadius: 20,
  },
  ideaTitle: {
    marginTop: 12,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
  },
  ideaDesc: {
    marginTop: 8,
    fontFamily: 'Manrope_400Regular',
    fontSize: 11,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 10,
    // Keeps the content above the floating tab bar (66 tall, 12 from the bottom)
    paddingBottom: 96,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  logo: {
    width: 65,
    height: 52,
  },
  flashlight: {
    width: 38,
    height: 38,
    borderRadius: 100,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    marginTop: 16,
    padding: 18,
    gap: 9,
    borderRadius: 22,
  },
  hintLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hintLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  hintText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    lineHeight: 21,
  },
  viewfinder: {
    marginTop: 23,
    height: 300,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  instruction: {
    marginBottom: 20,
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 100,
    backgroundColor: 'rgba(18, 42, 60, 0.6)',
  },
  success: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(11, 37, 53, 0.55)',
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 17,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  instructionText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  actions: {
    marginTop: 27,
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
  upload: {
    borderWidth: 1,
    gap: 11,
  },
  thumbnail: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  scanLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  uploadLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 15,
    lineHeight: 20,
  },
  galleryError: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
