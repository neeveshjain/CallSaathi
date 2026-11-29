/**
 * Design tokens, copied exactly from specs/DESIGN_SPEC.md "Foundations".
 * Do not round or substitute any value: the warm paper tones are deliberate.
 */

export type ColorScheme = 'light' | 'dark';
export type Scale = 'default' | 'senior';

export type Palette = {
  paper: string;
  surface: string;
  surfaceSunken: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  hairline: string;
  accent: string;
  accentInk: string;
  accentWash: string;
  ok: string;
  okWash: string;
  attention: string;
  attentionWash: string;
  danger: string;
  dangerWash: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  light: {
    paper: '#FBFBF9',
    surface: '#FFFFFF',
    surfaceSunken: '#F2F2EE',
    ink: '#141416',
    inkMuted: '#5B5D63',
    inkFaint: '#8A8D94',
    hairline: '#E3E3DE',
    accent: '#4B47D6',
    accentInk: '#FFFFFF',
    accentWash: '#EEEDFC',
    ok: '#0E7C5A',
    okWash: '#E4F3EC',
    attention: '#9A5B00',
    attentionWash: '#FCF0DC',
    danger: '#B3261E',
    dangerWash: '#FBE9E7',
  },
  dark: {
    paper: '#0E0F12',
    surface: '#17181C',
    surfaceSunken: '#1C1D22',
    ink: '#F3F3F1',
    inkMuted: '#A2A5AD',
    inkFaint: '#71747C',
    hairline: '#2A2C32',
    accent: '#8E8BFF',
    accentInk: '#141416',
    accentWash: '#1E1D3A',
    ok: '#4BD6A3',
    okWash: '#0E2A22',
    attention: '#F3B14E',
    attentionWash: '#2E2008',
    danger: '#FF6B5E',
    dangerWash: '#33110F',
  },
};

/** Bottom-sheet scrim: #000000 at 40%. */
export const scrim = 'rgba(0,0,0,0.4)';

export type TypeVariant =
  'display' | 'title' | 'headline' | 'bodyLarge' | 'body' | 'label' | 'caption';

export type TypeStyle = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600';
};

export const typeScales: Record<Scale, Record<TypeVariant, TypeStyle>> = {
  default: {
    display: {fontSize: 32, lineHeight: 40, fontWeight: '600'},
    title: {fontSize: 24, lineHeight: 32, fontWeight: '600'},
    headline: {fontSize: 20, lineHeight: 28, fontWeight: '600'},
    bodyLarge: {fontSize: 17, lineHeight: 26, fontWeight: '400'},
    body: {fontSize: 15, lineHeight: 22, fontWeight: '400'},
    label: {fontSize: 13, lineHeight: 18, fontWeight: '500'},
    caption: {fontSize: 12, lineHeight: 16, fontWeight: '400'},
  },
  senior: {
    display: {fontSize: 44, lineHeight: 54, fontWeight: '600'},
    title: {fontSize: 32, lineHeight: 42, fontWeight: '600'},
    headline: {fontSize: 28, lineHeight: 38, fontWeight: '600'},
    bodyLarge: {fontSize: 24, lineHeight: 36, fontWeight: '400'},
    body: {fontSize: 20, lineHeight: 30, fontWeight: '400'},
    label: {fontSize: 18, lineHeight: 26, fontWeight: '500'},
    caption: {fontSize: 16, lineHeight: 22, fontWeight: '400'},
  },
};

/** 4dp base scale: 4, 8, 12, 16, 24, 32, 48, 64. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  huge: 64,
} as const;

export type Metrics = {
  screenPadding: number;
  cardPadding: number;
  cardGap: number;
  radiusControl: number;
  radiusCard: number;
  radiusPill: number;
  touchTarget: number;
  stateLineHeight: number;
  micSize: number;
  buttonHeight: number;
  undoMs: number;
};

export const metrics: Record<Scale, Metrics> = {
  default: {
    screenPadding: 20,
    cardPadding: 16,
    cardGap: 12,
    radiusControl: 8,
    radiusCard: 16,
    radiusPill: 999,
    touchTarget: 48,
    stateLineHeight: 44,
    micSize: 96,
    buttonHeight: 56,
    undoMs: 6000,
  },
  senior: {
    screenPadding: 28,
    cardPadding: 24,
    cardGap: 20,
    radiusControl: 12,
    radiusCard: 20,
    radiusPill: 999,
    touchTarget: 72,
    stateLineHeight: 64,
    micSize: 140,
    buttonHeight: 96,
    undoMs: 12000,
  },
};

export const motion = {
  micro: 120,
  enterExit: 240,
  stateChange: 400,
  micPulse: 1200,
  reducedCrossFade: 100,
} as const;

/** System font scaling is honoured up to 200%. */
export const maxFontScale = 2;
