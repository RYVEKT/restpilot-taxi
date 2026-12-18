import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme';

const WEB_FOCUS_STYLE = `
  :root {
    color-scheme: light;
  }
  [role="button"]:focus-visible,
  [role="tab"]:focus-visible,
  [role="radio"]:focus-visible,
  [role="checkbox"]:focus-visible,
  [role="link"]:focus-visible,
  input:focus-visible,
  button:focus-visible,
  a:focus-visible {
    outline: 2.5px solid ${colors.focusBorder} !important;
    outline-offset: 2px !important;
    box-shadow: 0 0 0 5px ${colors.focusRing} !important;
  }
`;

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'restpilot-dads-focus';
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = WEB_FOCUS_STYLE;
    document.head.appendChild(style);
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
    </SafeAreaProvider>
  );
}
