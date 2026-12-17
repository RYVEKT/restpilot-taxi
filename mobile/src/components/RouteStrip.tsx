import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FREE_FLOW_MINUTES, STOPS } from '@/lib/planner';
import { colors } from '@/lib/theme';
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
  return (
    <View style={styles.wrap} accessibilityLabel="ルート上の休憩地点の位置">
      <View style={styles.track}>
        {NODES.map((node, index) => {
          const selected = node.stopId !== null && node.stopId === selectedStop;
          return (
            <Fragment key={node.key}>
              {index > 0 ? <View style={styles.segment} /> : null}
              <View style={styles.node}>
                <View
                  style={[
                    styles.dot,
                    node.stopId ? styles.dotStop : null,
                    selected && styles.dotSelected,
                  ]}
                >
                  {selected ? <View style={styles.dotCore} /> : null}
                </View>
                <Text style={[styles.label, selected && styles.labelSelected]}>{node.label}</Text>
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
  wrap: { paddingVertical: 6 },
  track: { flexDirection: 'row', alignItems: 'flex-start' },
  segment: { flex: 1, height: 2, backgroundColor: colors.line, marginTop: 7 },
  node: { width: 44, alignItems: 'center' },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotStop: { borderColor: colors.ink },
  dotSelected: { borderColor: colors.accent, backgroundColor: colors.accent },
  dotCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accentInk },
  label: { marginTop: 6, fontSize: 12.5, fontWeight: '600', color: colors.sub },
  labelSelected: { color: colors.accent, fontWeight: '800' },
  minutes: { marginTop: 1, fontSize: 11, color: colors.faint },
  minutesSelected: { color: colors.accent },
});
