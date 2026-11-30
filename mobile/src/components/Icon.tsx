import React from 'react';
import Svg, {Circle, Path} from 'react-native-svg';
import {useTheme} from '../theme/ThemeProvider';
import {Palette} from '../theme/tokens';

/**
 * One icon set: 2dp stroke, 24dp grid, rounded joins (DESIGN_SPEC "Icons").
 * Icons are decorative; the adjacent word always carries the meaning.
 */
const paths = {
  alert: ['M12 3.5 2.5 20h19L12 3.5Z', 'M12 10v4.5', 'M12 17.2v.3'],
  play: ['M7 4.5v15l12-7.5-12-7.5Z'],
  pause: ['M8 5v14', 'M16 5v14'],
  chevron: ['M9 5l7 7-7 7'],
  back: ['M15 5l-7 7 7 7'],
  check: ['M4.5 12.5l5 5 10-11'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  mic: [
    'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z',
    'M5.5 11.5a6.5 6.5 0 0 0 13 0',
    'M12 18v3',
    'M8.5 21h7',
  ],
  home: ['M4 10.5 12 4l8 6.5V20H4v-9.5Z', 'M10 20v-5h4v5'],
  phone: [
    'M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z',
  ],
  rules: ['M4 7h10', 'M18 7h2', 'M4 17h2', 'M10 17h10'],
  person: [
    'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    'M4.5 20.5a7.5 7.5 0 0 1 15 0',
  ],
  mail: ['M3.5 6h17v12h-17V6Z', 'M3.5 7l8.5 6.5L20.5 7'],
  'arrow-up-right': ['M7 17 17 7', 'M9 7h8v8'],
  shield: ['M12 3 5 6v5.5c0 4.3 2.8 7.6 7 9.5 4.2-1.9 7-5.2 7-9.5V6l-7-3Z'],
  'shield-alert': [
    'M12 3 5 6v5.5c0 4.3 2.8 7.6 7 9.5 4.2-1.9 7-5.2 7-9.5V6l-7-3Z',
    'M12 8.5v4',
    'M12 15.6v.3',
  ],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', 'M16.2 16.2 20.5 20.5'],
  clock: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z', 'M12 7.5V12l3 2'],
  trash: ['M4.5 7h15', 'M9.5 7V4.5h5V7', 'M6.5 7l1 13h9l1-13'],
  undo: ['M8 5 4 9l4 4', 'M4 9h9.5a5.5 5.5 0 0 1 0 11H10'],
  // Three filled dots, drawn as short round-capped strokes.
  more: ['M12 5v.01', 'M12 12v.01', 'M12 19v.01'],
  bell: ['M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z', 'M10 20.5h4'],
  people: [
    'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
    'M2.5 20a6.5 6.5 0 0 1 13 0',
    'M16 5.2a3.5 3.5 0 0 1 0 6.6',
    'M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
  ],
  calendar: ['M4 6h16v14H4V6Z', 'M4 10.5h16', 'M8.5 3.5v4', 'M15.5 3.5v4'],
  info: [
    'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z',
    'M12 11v5.5',
    'M12 7.6v.3',
  ],
  'bell-off': [
    'M8 6a6 6 0 0 1 10 5v3',
    'M6 11v5.5l-1.5 2H17',
    'M10 20.5h4',
    'M4 4l16 16',
  ],
  speaker: [
    'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z',
    'M15.5 9a4 4 0 0 1 0 6',
    'M18 6.5a7.5 7.5 0 0 1 0 11',
  ],
  heart: [
    'M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.5 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z',
  ],
  ban: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z', 'M6 6l12 12'],
} as const;

export type IconName = keyof typeof paths | 'dot';

type Props = {
  name: IconName;
  size?: number;
  color?: keyof Palette;
  /** Fill the shape instead of stroking it (play glyphs). */
  filled?: boolean;
};

export function Icon({name, size = 24, color = 'ink', filled}: Props) {
  const {colors} = useTheme();
  const c = colors[color];
  if (name === 'dot') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={12} fill={c} />
      </Svg>
    );
  }
  const knobs =
    name === 'rules' ? (
      <>
        <Circle cx={16} cy={7} r={2} stroke={c} strokeWidth={2} fill="none" />
        <Circle cx={8} cy={17} r={2} stroke={c} strokeWidth={2} fill="none" />
      </>
    ) : null;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {paths[name].map(d => (
        <Path
          key={d}
          d={d}
          stroke={c}
          strokeWidth={name === 'more' ? 3.5 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={filled || name === 'play' ? c : 'none'}
        />
      ))}
      {knobs}
    </Svg>
  );
}
