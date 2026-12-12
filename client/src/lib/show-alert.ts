import { Alert, Platform, type AlertButton } from 'react-native';

export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = [title, message].filter(Boolean).join('\n\n');
  const action = buttons?.find((button) => button.style !== 'cancel');
  if (action?.onPress && buttons?.some((button) => button.style === 'cancel')) {
    if (window.confirm(`${text}\n\n${action.text}`)) action.onPress();
    return;
  }

  window.alert(text);
  action?.onPress?.();
}
