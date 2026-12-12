import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  ImageBackground,
  Pressable,
  Linking,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';

import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/show-alert';

// Reads an option of a config plugin from app.json, e.g. the expo-camera permission text
function getPluginOption(plugin: string, option: string): string | undefined {
  const entry = Constants.expoConfig?.plugins?.find(
    (item) => Array.isArray(item) && item[0] === plugin
  );
  return Array.isArray(entry) ? entry[1]?.[option] : undefined;
}

function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Доброе утро';
  if (hour >= 12 && hour < 18) return 'Добрый день';
  if (hour >= 18 && hour < 23) return 'Добрый вечер';
  return 'Доброй ночи';
}

type ScanPhase = 'idle' | 'camera' | 'capturing' | 'preview';

const CAMERA_PERMISSION_TEXT =
  getPluginOption('expo-camera', 'cameraPermission') ?? 'Камера нужна, чтобы сканировать продукты';
const GALLERY_PERMISSION_TEXT =
  getPluginOption('expo-image-picker', 'photosPermission') ?? 'Доступ к галерее нужен, чтобы выбрать фото';

// Главная: приветствие и сканер продуктов
export default function HomeScreen() {
  const theme = useTheme();
  // Защита от двойного нажатия: второй тап не откроет тот же экран ещё раз
  const router = useGuardedRouter();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [phase, setPhase] = useState<ScanPhase>('idle');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const pickerBusy = useRef(false);
  const focusVersion = useRef(0);
  const [torchOn, setTorchOn] = useState(false);

  // Останавливаем камеру и сбрасываем ошибки при уходе с главной.
  useFocusEffect(
    useCallback(
      () => () => {
        focusVersion.current += 1;
        setCameraReady(false);
        setTorchOn(false);
        setGalleryError(null);
        setPhase((current) => (current === 'camera' || current === 'capturing' ? 'idle' : current));
      },
      []
    )
  );

  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  const scanDisabled = isPicking || phase === 'capturing' || (phase === 'camera' && !cameraReady);
  const galleryDisabled = isPicking || phase === 'capturing';

  const pickGalleryPhoto = async () => {
    if (pickerBusy.current || phase === 'capturing') return;
    const version = focusVersion.current;
    pickerBusy.current = true;
    setIsPicking(true);
    setGalleryError(null);

    try {
      // On web the picker must open directly from the user's button press.
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (version !== focusVersion.current) return;
        if (!permission.granted) {
          showAlert(
            'Нет доступа к галерее',
            GALLERY_PERMISSION_TEXT,
            permission.canAskAgain
              ? [{ text: 'OK' }]
              : [
                  { text: 'Отмена', style: 'cancel' },
                  {
                    text: 'Открыть настройки',
                    onPress: () => Linking.openSettings().catch(() => {
                      if (version === focusVersion.current) {
                        setGalleryError('Не удалось открыть настройки. Разрешите доступ к фото в настройках приложения.');
                      }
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
      if (result.canceled || version !== focusVersion.current) return;

      const photo = result.assets?.[0];
      if (!photo?.uri) throw new Error('No image returned');
      setImageUri(photo.uri);
      setCameraReady(false);
      setTorchOn(false);
      setPhase('preview');
      openPreview(photo.uri);
    } catch {
      if (version === focusVersion.current) {
        setGalleryError('Не удалось выбрать фото. Попробуйте еще раз.');
      }
    } finally {
      pickerBusy.current = false;
      setIsPicking(false);
    }
  };

  // Preview -> Results -> Recipe detail (src/app/recipes)
  const openPreview = (uri: string) => {
    router.push({ pathname: '/recipes/preview', params: { uri } });
  };

  const closeCamera = () => {
    cameraRef.current = null;
    setCameraReady(false);
    setTorchOn(false);
    setPhase(imageUri ? 'preview' : 'idle');
  };

  const openCamera = () => {
    setGalleryError(null);
    setCameraReady(false);
    // Каждый раз камера открывается с выключенным фонариком
    setTorchOn(false);
    setPhase('camera');
  };

  const cameraOpen = phase === 'camera' || phase === 'capturing';
  // Фонарик работает только вместе с камерой (enableTorch у CameraView)
  const torchActive = torchOn && cameraOpen;

  const takeScan = async () => {
    const camera = cameraRef.current;
    if (!camera || !cameraReady) {
      return;
    }

    const version = focusVersion.current;
    const isCurrentCapture = () => cameraRef.current === camera && focusVersion.current === version;

    setPhase('capturing');
    try {
      const photo = await camera.takePictureAsync({ quality: 0.7 });
      if (!isCurrentCapture()) return;
      if (!photo?.uri) throw new Error('No photo returned');
      closeCamera();
      openPreview(photo.uri);
    } catch {
      if (!isCurrentCapture()) return;
      setPhase('camera');
      showAlert('Не удалось сделать снимок', 'Попробуйте еще раз');
    }
  };

  // Открывает камеру, при необходимости спрашивая разрешение. true, если камера открыта
  const openCameraWithPermission = async (): Promise<boolean> => {
    // The simulator has no camera, expo-camera returns a generated photo there instead
    if (cameraPermission?.granted || (Platform.OS !== 'web' && !Device.isDevice)) {
      openCamera();
      return true;
    }

    const version = focusVersion.current;
    let granted = false;
    let canAskAgain = true;
    try {
      // The system dialog shows the cameraPermission text from the expo-camera plugin
      ({ granted, canAskAgain } = await requestCameraPermission());
    } catch (error) {
      if (version === focusVersion.current) {
        showAlert('Не удалось открыть камеру', error instanceof Error ? error.message : undefined);
      }
      return false;
    }

    if (version !== focusVersion.current) return false;

    if (granted) {
      openCamera();
      return true;
    }

    showAlert(
      'Нет доступа к камере',
      Platform.OS === 'web' ? 'Разрешите доступ к камере в настройках сайта.' : CAMERA_PERMISSION_TEXT,
      canAskAgain || Platform.OS === 'web'
        ? [{ text: 'OK' }]
        : [
            { text: 'Отмена', style: 'cancel' },
            {
              text: 'Открыть настройки',
              onPress: () => void Linking.openSettings().catch(() => {
                showAlert('Не удалось открыть настройки', 'Разрешите доступ к камере в настройках приложения.');
              }),
            },
          ]
    );
    return false;
  };

  const handleScan = async () => {
    if (pickerBusy.current) return;
    if (phase === 'camera') {
      await takeScan();
      return;
    }
    await openCameraWithPermission();
  };

  // Фонарик подсвечивает полки при съёмке. Если камера ещё закрыта, сначала открываем её
  const toggleTorch = async () => {
    if (torchActive) {
      setTorchOn(false);
      return;
    }
    if (pickerBusy.current || phase === 'capturing') return;
    if (!cameraOpen && !(await openCameraWithPermission())) return;
    setTorchOn(true);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.screen }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Image style={styles.logo} source={require('@/assets/img/logo.png')} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={torchActive ? 'Выключить фонарик' : 'Включить фонарик'}
            accessibilityState={{ selected: torchActive, disabled: isPicking }}
            disabled={isPicking}
            onPress={toggleTorch}
            hitSlop={6}
            style={({ pressed }) => [
              styles.flashlight,
              torchActive
                ? { backgroundColor: theme.accent, borderColor: theme.accent }
                : { backgroundColor: theme.iconButton, borderColor: theme.iconButtonBorder },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={torchActive ? 'flashlight' : 'flashlight-outline'}
              size={21}
              color={torchActive ? '#FFFFFF' : theme.icon}
            />
          </Pressable>
        </View>

        <View style={styles.headerText}>
          <Text style={[styles.greeting, { color: theme.textMuted }]}>
            {greeting(new Date().getHours())}
          </Text>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>Что приготовим сегодня?</Text>
        </View>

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
          {cameraOpen && (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchActive}
              onCameraReady={() => setCameraReady(true)}
              onMountError={({ message }) => {
                closeCamera();
                showAlert('Не удалось запустить камеру', message);
              }}
            />
          )}
          <LinearGradient
            style={StyleSheet.absoluteFill}
            colors={['rgba(11, 37, 53, 0)', 'rgba(11, 37, 53, 0)', 'rgba(11, 37, 53, 0.65)']}
            locations={[0, 0.6, 1]}
          />
          <View style={styles.instruction}>
            <Text style={styles.instructionText}>
              {phase === 'preview' ? 'Фото из галереи выбрано' : 'Поместите продукты в кадр'}
            </Text>
          </View>
          {cameraOpen && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Закрыть камеру"
              onPress={closeCamera}
              style={({ pressed }) => [styles.closeCamera, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          )}
        </ImageBackground>

        <View style={styles.actions}>
          {galleryError && (
            <View style={[styles.errorBanner, { backgroundColor: theme.dangerSurface }]}>
              <Ionicons name="alert-circle-outline" size={20} color={theme.danger} />
              <Text accessibilityRole="alert" style={[styles.galleryError, { color: theme.danger }]}>
                {galleryError}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Скрыть сообщение об ошибке"
                onPress={() => setGalleryError(null)}
                hitSlop={8}
              >
                <Ionicons name="close" size={20} color={theme.danger} />
              </Pressable>
            </View>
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
    // Keeps the content above the floating tab bar (66 tall, 12 from the bottom)
    paddingBottom: 110,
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
  headerText: {
    marginTop: 20,
    gap: 6,
  },
  greeting: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 19,
  },
  heading: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 26,
    lineHeight: 32,
  },
  hint: {
    marginTop: 20,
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
    // The screen scrolls now, so the viewfinder gets a fixed height instead of flex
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
  closeCamera: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 42, 60, 0.8)',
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 12,
  },
  galleryError: {
    flex: 1,
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.7,
  },
});
