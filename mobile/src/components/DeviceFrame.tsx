import type { ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, fontSize, radius } from '@/lib/theme';

/** Thin decorative frame that makes the driver view read as one physical device. */
export function DeviceFrame({
  children,
  playback = false,
  testID,
}: {
  children: ReactNode;
  playback?: boolean;
  testID?: string;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width < 520;
  const frameWidth = Math.min(430, Math.max(300, width - (compact ? 20 : 48)));
  const frameHeight = Math.min(800, Math.max(620, height - (playback ? 152 : compact ? 92 : 112)));

  return (
    <View style={styles.wrap}>
      <View
        testID={testID}
        style={[
          styles.bezel,
          compact && styles.bezelCompact,
          { width: frameWidth, height: frameHeight },
        ]}
      >
        <View style={styles.screen}>
          <View style={styles.statusBar}>
            <Text style={styles.statusTime}>DEMO</Text>
            <View style={styles.island} />
            <Text style={styles.statusIcons}>5G  ●●●</Text>
          </View>
          <View style={styles.content}>{children}</View>
          <View style={styles.homeIndicatorWrap} pointerEvents="none">
            <View style={styles.homeIndicator} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 8 },
  bezel: {
    backgroundColor: '#24241F',
    borderRadius: 46,
    padding: 11,
    shadowColor: '#1B1B18',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  bezelCompact: { borderRadius: 38, padding: 7 },
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 36,
    overflow: 'hidden',
  },
  statusBar: {
    height: 32,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
  },
  statusTime: { fontSize: fontSize.caption, fontWeight: '800', color: colors.ink, width: 52 },
  island: {
    width: 72,
    height: 19,
    borderRadius: radius.pill,
    backgroundColor: '#24241F',
  },
  statusIcons: { fontSize: 10, fontWeight: '700', color: colors.sub, width: 52, textAlign: 'right' },
  content: { flex: 1 },
  homeIndicatorWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 7,
    alignItems: 'center',
  },
  homeIndicator: {
    width: 108,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
  },
});
