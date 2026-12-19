import Svg, { Circle, G, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { FREE_FLOW_MINUTES, STOPS } from '@/lib/planner';
import {
  SIM_ROUTE_POINTS,
  routePointAt,
  routePointsUpTo,
  type SimulationSnapshot,
  type SimulationTimeline,
} from '@/lib/simulation';
import { colors, monoFont } from '@/lib/theme';
import type { Alternative } from '@/lib/types';

const MAP_VIEWBOX = { width: 800, height: 460 };
const MAP_LAND = '#F5F7F6';
const MAP_SEA = '#DDEBF4';
const MAP_COAST = '#B9D3E6';
const MAP_GRID = '#E4EAE7';
const MAP_ROAD = '#E2E7E4';
const MAP_ROUTE_BASE = '#B6D9C9';

function pointsString(points: { x: number; y: number }[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}

function stopFraction(minutesFromStart: number): number {
  return minutesFromStart / FREE_FLOW_MINUTES;
}

function StopMarker({
  id,
  x,
  y,
  labelBelow,
  passed,
  isRestStop,
  muted,
}: {
  id: string;
  x: number;
  y: number;
  labelBelow: boolean;
  passed: boolean;
  isRestStop: boolean;
  muted: boolean;
}) {
  const labelY = labelBelow ? y + 34 : y - 28;
  const labelColor = isRestStop ? colors.accent : muted ? colors.faint : colors.sub;
  return (
    <G>
      {isRestStop ? (
        <Circle
          cx={x}
          cy={y}
          r={22}
          fill={colors.accentSoft}
          fillOpacity={0.55}
          stroke={colors.accent}
          strokeWidth={1.6}
          strokeDasharray="4 4"
        />
      ) : null}
      <Circle
        cx={x}
        cy={y}
        r={13}
        fill={passed ? colors.accent : colors.surface}
        stroke={colors.lineStrong}
        strokeWidth={2.2}
        opacity={muted && !passed ? 0.72 : 1}
      />
      <SvgText
        x={x}
        y={y + 4.5}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight="800"
        fill={passed ? colors.accentInk : muted ? colors.sub : colors.ink}
      >
        {id}
      </SvgText>
      <SvgText
        x={x}
        y={labelY}
        textAnchor="middle"
        fontSize={12}
        fontWeight="700"
        fill={labelColor}
      >
        {`${id}地点${isRestStop ? '・休憩' : ''}`}
      </SvgText>
    </G>
  );
}

export function SimulationMap({
  snapshot,
  timeline,
  alternatives,
}: {
  snapshot: SimulationSnapshot;
  timeline: SimulationTimeline;
  alternatives?: Alternative[];
}) {
  const allPoints = pointsString(SIM_ROUTE_POINTS);
  const traveledPoints = pointsString(routePointsUpTo(snapshot.routeFraction));
  const truck = routePointAt(snapshot.routeFraction);
  const restStop = STOPS.find((stop) => stop.id === timeline.restStop) ?? STOPS[0];
  const stopPositions = STOPS.map((stop) => {
    const point = routePointAt(stopFraction(stop.minutes_from_start));
    return { ...stop, point };
  });
  const restPoint =
    stopPositions.find((stop) => stop.id === restStop.id)?.point ?? stopPositions[0].point;
  const annotationAbove = restStop.id !== 'A';
  const annotationY = annotationAbove ? restPoint.y - 58 : restPoint.y + 40;

  function alternativeStatus(id: string): Alternative['status'] | undefined {
    return alternatives?.find((alt) => alt.stop_id === id)?.status;
  }

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
      preserveAspectRatio="xMidYMid meet"
      accessibilityLabel={`東京から岐阜羽島ICまでの合成ルートマップ（${restStop.id}地点で休憩）`}
    >
      <Rect x={0} y={0} width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill={MAP_LAND} />

      {/* subtle map grid */}
      {[160, 320, 480, 640].map((x) => (
        <Path key={`v${x}`} d={`M ${x} 0 V 460`} stroke={MAP_GRID} strokeWidth={1} opacity={0.75} />
      ))}
      {[115, 230, 345].map((y) => (
        <Path key={`h${y}`} d={`M 0 ${y} H 800`} stroke={MAP_GRID} strokeWidth={1} opacity={0.75} />
      ))}

      {/* sea and coastline */}
      <Path
        d="M 0 356 C 90 334 168 350 246 374 C 330 400 408 372 492 354 C 574 337 660 350 800 336 L 800 460 L 0 460 Z"
        fill={MAP_SEA}
      />
      <Path
        d="M 0 356 C 90 334 168 350 246 374 C 330 400 408 372 492 354 C 574 337 660 350 800 336"
        fill="none"
        stroke={MAP_COAST}
        strokeWidth={2}
      />

      {/* secondary roads */}
      <Path
        d="M 40 282 C 170 250 310 272 470 282 C 590 290 700 252 780 222"
        fill="none"
        stroke={MAP_ROAD}
        strokeWidth={7}
        strokeLinecap="round"
      />
      <Path
        d="M 230 52 C 330 102 450 122 590 102 C 660 92 730 96 790 122"
        fill="none"
        stroke={MAP_ROAD}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <Path
        d="M 612 50 C 572 150 612 240 682 330"
        fill="none"
        stroke={MAP_ROAD}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <Path
        d="M 90 70 C 170 120 260 135 350 130"
        fill="none"
        stroke={MAP_ROAD}
        strokeWidth={4}
        strokeLinecap="round"
      />

      {/* labels */}
      <SvgText x={168} y={426} textAnchor="middle" fontSize={12.5} fill="#5C829E" letterSpacing={1.2} fontWeight="700">
        駿河湾（合成マップ）
      </SvgText>
      <SvgText x={782} y={442} textAnchor="end" fontSize={10} fill="#6C8DA6" fontWeight="600">
        実際の道路形状・方位とは異なります
      </SvgText>

      {/* route casing and base */}
      <Polyline
        points={allPoints}
        fill="none"
        stroke={colors.surface}
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points={allPoints}
        fill="none"
        stroke={MAP_ROUTE_BASE}
        strokeWidth={7.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points={traveledPoints}
        fill="none"
        stroke={colors.accent}
        strokeWidth={7.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* departure and destination */}
      <Circle cx={92} cy={188} r={9.5} fill={colors.surface} stroke={colors.accent} strokeWidth={3} />
      <Circle cx={92} cy={188} r={3.5} fill={colors.accent} />
      <SvgText x={92} y={142} textAnchor="middle" fontSize={15.5} fontWeight="800" fill={colors.ink}>
        東京
      </SvgText>
      <SvgText x={92} y={159} textAnchor="middle" fontSize={11} fontWeight="600" fill={colors.sub}>
        {`${timeline.departureClock} 出発`}
      </SvgText>

      <Circle
        cx={706}
        cy={300}
        r={snapshot.phase === 'arrived' ? 11.5 : 9.5}
        fill={snapshot.phase === 'arrived' ? colors.accent : colors.surface}
        stroke={colors.accent}
        strokeWidth={3}
      />
      <SvgText x={706} y={251} textAnchor="middle" fontSize={15.5} fontWeight="800" fill={colors.ink}>
        岐阜羽島IC
      </SvgText>
      <SvgText x={706} y={268} textAnchor="middle" fontSize={11} fontWeight="600" fill={colors.sub}>
        {`${timeline.arrivalClock} 到着予定`}
      </SvgText>

      {/* rest-stop candidates */}
      {stopPositions.map((stop) => {
        const fraction = stopFraction(stop.minutes_from_start);
        const isRestStop = stop.id === timeline.restStop;
        const passed = snapshot.routeFraction >= fraction - 1e-9;
        return (
          <StopMarker
            key={stop.id}
            id={stop.id}
            x={stop.point.x}
            y={stop.point.y}
            labelBelow={stop.id !== 'A'}
            passed={passed}
            isRestStop={isRestStop}
            muted={alternativeStatus(stop.id) === 'infeasible' && !isRestStop && !passed}
          />
        );
      })}

      {/* rest stop window annotation */}
      {snapshot.phase === 'resting' ? (
        <G>
          <Rect
            x={restPoint.x - 46}
            y={annotationY}
            width={92}
            height={24}
            rx={12}
            fill={colors.accentSoft}
            stroke={colors.accentLine}
            strokeWidth={1.2}
          />
          <SvgText
            x={restPoint.x}
            y={annotationY + 16}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight="800"
            fill={colors.accentOnSoft}
          >
            {`休憩 ${timeline.restStartClock}-${timeline.restEndClock}`}
          </SvgText>
        </G>
      ) : null}

      {/* moving truck marker */}
      <G transform={`translate(${truck.x} ${truck.y})`}>
        {snapshot.parkingBrake ? (
          <Circle r={28} fill={colors.accentSoft} fillOpacity={0.35} stroke={colors.accent} strokeWidth={2} opacity={0.45} />
        ) : null}
        <G transform={`rotate(${truck.angleDeg})`}>
          <Circle r={20} fill={colors.surface} stroke={colors.accent} strokeWidth={2} />
          <G transform="translate(-18 -11)">
            <Rect x={0} y={2} width={23} height={15} rx={3} fill={colors.accent} />
            <Rect x={4} y={5} width={3.5} height={8} rx={1.2} fill={colors.surface} opacity={0.35} />
            <Path d="M 23 6 L 30 6 L 35 11 L 35 17 L 23 17 Z" fill={colors.accent} />
            <Rect x={25} y={8} width={5} height={5} rx={1} fill={colors.accentSoft} />
            <Circle cx={7} cy={18} r={3.4} fill={colors.ink} />
            <Circle cx={7} cy={18} r={1.2} fill={colors.surfaceMuted} />
            <Circle cx={27} cy={18} r={3.4} fill={colors.ink} />
            <Circle cx={27} cy={18} r={1.2} fill={colors.surfaceMuted} />
          </G>
        </G>
      </G>

      {/* fixed simulation clock pill */}
      <G transform="translate(712 30)">
        <Rect x={-48} y={-14} width={96} height={28} rx={14} fill={colors.surface} stroke={colors.line} strokeWidth={1.2} />
        <SvgText
          x={0}
          y={4.5}
          textAnchor="middle"
          fontSize={12.5}
          fontWeight="800"
          fill={colors.ink}
          fontFamily={monoFont}
        >
          {snapshot.clock}
        </SvgText>
      </G>
    </Svg>
  );
}
