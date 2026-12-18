import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FREE_FLOW_MINUTES, STOPS } from '@/lib/planner';
import { colors, fontSize, radius, tabularNums } from '@/lib/theme';
import type { StopId } from '@/lib/types';

interface Node {
  key: string;
  label: string;
  minutes: number;
  stopId: StopId | null;
}

const NODES: Node[] = [
  { key: 'start', label: '出発', minutes: 0, stopId: null },
  ...STOPS.map((stop) => ({
    key: stop.id,
    label: stop.id,
    minutes: stop.minutes_from_start,
    stopId: stop.id,
  })),
  { key: 'goal', label: '到着', minutes: FREE_FLOW_MINUTES, stopId: null },
];

export function RouteStrip({ selectedStop }: { selectedStop: StopId | null }) {
  const selectedIndex = selectedStop
    ? NODES.findIndex((node) => node.stopId === selectedStop)
    : -1;

  return (
    <View style={styles.wrap} accessibilityLabel="ルート上の休憩地点の位置">
      <View style={styles.track}>
        {NODES.map((node, index) => {
          const selected = node.stopId !== null && node.stopId === selectedStop;
          const passed = selectedIndex > 0 && index < selectedIndex;
          return (
            <Fragment key={node.key}>
              {index > 0 ? (
                <View
                  style={[
                    styles.segment,
                    index <= selectedIndex && styles.segmentActive,
                  ]}
                />
              ) : null}
              <View style={styles.node}>
                <View style={[styles.dotHalo, selected && styles.dotHaloSelected]}>
                  <View
                    style={[
                      styles.dot,
                      node.stopId ? styles.dotStop : null,
                      passed && styles.dotPassed,
                      selected && styles.dotSelected,
                    ]}
                  >
                    {selected ? <View style={styles.dotCore} /> : null}
                  </View>
                </View>
                <Text style={[styles.label, selected && styles.labelSelected]}>
                  {node.label}
                </Text>
                <Text style={[styles.minutes, selected && styles.minutesSelected]}>
                  {node.minutes === 0 ? '0分' : `${node.minutes}分`}
                </Text>
              </View>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    marginTop: 14,
  },
  track: { flexDirection: 'row', alignItems: 'flex-start' },
  segment: {
    flex: 1,
    height: 3,
    backgroundColor: colors.line,
    marginTop: 12,
    borderRadius: 2,
  },
  segmentActive: { backgroundColor: colors.accent },
  node: { width: 46, alignItems: 'center' },
  dotHalo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotHaloSelected: {
    backgroundColor: colors.accentSoft,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.lineInteractive,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotStop: { borderColor: colors.sub },
  dotPassed: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  dotSelected: { borderColor: colors.accent, backgroundColor: colors.accent },
  dotCore: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accentInk },
  label: {
    marginTop: 6,
    fontSize: fontSize.caption,
    fontWeight: '700',
    color: colors.sub,
  },
  labelSelected: { color: colors.accent, fontWeight: '800' },
  minutes: {
    marginTop: 2,
    fontSize: 11.5,
    color: colors.faint,
    fontWeight: '600',
    ...tabularNums,
  },
  minutesSelected: { color: colors.accentOnSoft, fontWeight: '700' },
});
