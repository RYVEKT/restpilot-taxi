import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DeviceFrame } from '@/components/DeviceFrame';
import { DriverApp } from '@/components/DriverApp';
import { DemoBanner, Eyebrow, ModeBadge } from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { colors, fontSize, radius, space } from '@/lib/theme';

export default function DriverScreen() {
  const router = useRouter();
  const mode = useApiMode();

  useEffect(() => {
    void checkHealth();
  }, []);

  function goHome() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={goHome}
            hitSlop={10}
            accessibilityRole="button"
            style={styles.backButton}
          >
            <Text style={styles.backText}>← ホーム</Text>
          </Pressable>
          <View style={styles.topRight}>
            <DemoBanner />
            <ModeBadge mode={mode} />
          </View>
        </View>

        <View style={styles.captionRow}>
          <Eyebrow>DRIVER DEVICE</Eyebrow>
          <Text style={styles.captionText}>
            1台の端末モックの中で、乗務開始から休憩記録まで操作します。
          </Text>
        </View>

        <DeviceFrame testID="driver-device-frame">
          <DriverApp />
        </DeviceFrame>

        <Text style={styles.footnote}>
          表示しているデータはすべて合成データです。実際の交通情報・駐車場の満空・法令の判断には使えません。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: space.md,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  backButton: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  backText: { fontSize: fontSize.small, fontWeight: '600', color: colors.sub },
  captionRow: { width: '100%', maxWidth: 430, marginBottom: 4 },
  captionText: { fontSize: 11, color: colors.sub, lineHeight: 16, marginTop: 3 },
  footnote: {
    width: '100%',
    maxWidth: 430,
    fontSize: 10.5,
    color: colors.faint,
    lineHeight: 16,
    marginTop: 8,
  },
});
