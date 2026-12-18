import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { colors } from '@/lib/theme';

export type IconName =
  | 'truck'
  | 'chevron-right'
  | 'chevron-left'
  | 'check'
  | 'alert-triangle'
  | 'alert-circle'
  | 'info'
  | 'shield-check'
  | 'moon'
  | 'clock'
  | 'map-pin'
  | 'navigation'
  | 'thermometer'
  | 'wind'
  | 'activity'
  | 'play'
  | 'pause'
  | 'rotate-ccw'
  | 'refresh-cw'
  | 'external-link'
  | 'sliders'
  | 'route'
  | 'dashboard'
  | 'user'
  | 'radio';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({
  name,
  size = 18,
  color = colors.ink,
  strokeWidth = 2,
}: IconProps) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {name === 'truck' ? (
        <>
          <Path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" {...common} />
          <Path d="M15 18H9" {...common} />
          <Path
            d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"
            {...common}
          />
          <Circle cx={17} cy={18} r={2} {...common} />
          <Circle cx={7} cy={18} r={2} {...common} />
        </>
      ) : null}

      {name === 'chevron-right' ? <Polyline points="9 18 15 12 9 6" {...common} /> : null}
      {name === 'chevron-left' ? <Polyline points="15 18 9 12 15 6" {...common} /> : null}
      {name === 'check' ? <Polyline points="20 6 9 17 4 12" {...common} /> : null}

      {name === 'alert-triangle' ? (
        <>
          <Path
            d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
            {...common}
          />
          <Line x1={12} y1={9} x2={12} y2={13} {...common} />
          <Line x1={12} y1={17} x2={12.01} y2={17} {...common} />
        </>
      ) : null}

      {name === 'alert-circle' ? (
        <>
          <Circle cx={12} cy={12} r={10} {...common} />
          <Line x1={12} y1={8} x2={12} y2={12} {...common} />
          <Line x1={12} y1={16} x2={12.01} y2={16} {...common} />
        </>
      ) : null}

      {name === 'info' ? (
        <>
          <Circle cx={12} cy={12} r={10} {...common} />
          <Line x1={12} y1={16} x2={12} y2={12} {...common} />
          <Line x1={12} y1={8} x2={12.01} y2={8} {...common} />
        </>
      ) : null}

      {name === 'shield-check' ? (
        <>
          <Path
            d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"
            {...common}
          />
          <Polyline points="9 12 11 14 15 10" {...common} />
        </>
      ) : null}

      {name === 'moon' ? (
        <Path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" {...common} />
      ) : null}

      {name === 'clock' ? (
        <>
          <Circle cx={12} cy={12} r={10} {...common} />
          <Polyline points="12 6 12 12 16 14" {...common} />
        </>
      ) : null}

      {name === 'map-pin' ? (
        <>
          <Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" {...common} />
          <Circle cx={12} cy={10} r={3} {...common} />
        </>
      ) : null}

      {name === 'navigation' ? (
        <Path d="M3 11 22 2 13 21 11 13 3 11Z" {...common} />
      ) : null}

      {name === 'thermometer' ? (
        <Path
          d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"
          {...common}
        />
      ) : null}

      {name === 'wind' ? (
        <>
          <Path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" {...common} />
          <Path d="M9.6 4.6A2 2 0 1 1 11 8H2" {...common} />
          <Path d="M12.6 19.4A2 2 0 1 0 14 16H2" {...common} />
        </>
      ) : null}

      {name === 'activity' ? (
        <Polyline points="22 12 18 12 15 21 9 3 6 12 2 12" {...common} />
      ) : null}

      {name === 'play' ? (
        <Path
          d="M6 4l14 8-14 8V4Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={color}
        />
      ) : null}

      {name === 'pause' ? (
        <>
          <Rect x={6} y={4} width={4} height={16} rx={1} fill={color} />
          <Rect x={14} y={4} width={4} height={16} rx={1} fill={color} />
        </>
      ) : null}

      {name === 'rotate-ccw' ? (
        <>
          <Path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" {...common} />
          <Polyline points="3 3 3 8 8 8" {...common} />
        </>
      ) : null}

      {name === 'refresh-cw' ? (
        <>
          <Path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" {...common} />
          <Polyline points="3 3 3 8 8 8" {...common} />
          <Path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" {...common} />
          <Polyline points="16 16 21 16 21 21" {...common} />
        </>
      ) : null}

      {name === 'external-link' ? (
        <>
          <Path d="M15 3h6v6" {...common} />
          <Path d="M10 14 21 3" {...common} />
          <Path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" {...common} />
        </>
      ) : null}

      {name === 'sliders' ? (
        <>
          <Line x1={4} y1={21} x2={4} y2={14} {...common} />
          <Line x1={4} y1={10} x2={4} y2={3} {...common} />
          <Line x1={12} y1={21} x2={12} y2={12} {...common} />
          <Line x1={12} y1={8} x2={12} y2={3} {...common} />
          <Line x1={20} y1={21} x2={20} y2={16} {...common} />
          <Line x1={20} y1={12} x2={20} y2={3} {...common} />
          <Line x1={2} y1={14} x2={6} y2={14} {...common} />
          <Line x1={10} y1={8} x2={14} y2={8} {...common} />
          <Line x1={18} y1={16} x2={22} y2={16} {...common} />
        </>
      ) : null}

      {name === 'route' ? (
        <>
          <Circle cx={6} cy={19} r={3} {...common} />
          <Path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" {...common} />
          <Circle cx={18} cy={5} r={3} {...common} />
        </>
      ) : null}

      {name === 'dashboard' ? (
        <>
          <Rect x={3} y={3} width={7} height={9} rx={1.5} {...common} />
          <Rect x={14} y={3} width={7} height={5} rx={1.5} {...common} />
          <Rect x={14} y={12} width={7} height={9} rx={1.5} {...common} />
          <Rect x={3} y={16} width={7} height={5} rx={1.5} {...common} />
        </>
      ) : null}

      {name === 'user' ? (
        <>
          <Path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" {...common} />
          <Circle cx={12} cy={7} r={4} {...common} />
        </>
      ) : null}

      {name === 'radio' ? (
        <>
          <Circle cx={12} cy={12} r={2} fill={color} />
          <Path d="M16.24 7.76a6 6 0 0 1 0 8.49" {...common} />
          <Path d="M7.76 16.24a6 6 0 0 1 0-8.49" {...common} />
          <Path d="M19.07 4.93a10 10 0 0 1 0 14.14" {...common} />
          <Path d="M4.93 19.07a10 10 0 0 1 0-14.14" {...common} />
        </>
      ) : null}
    </Svg>
  );
}
