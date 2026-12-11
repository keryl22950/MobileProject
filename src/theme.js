const background = '#101827';

export const colors = {
  background,
  card: '#22314A',
  primary: '#749CFF',
  text: '#EDF3FF',
  muted: '#94A3B8',
  border: '#334155',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  onPrimary: background,
};

export const switchTrackColors = { false: colors.border, true: colors.primary };
export const gradients = {
  background: ['#1A2A43', colors.background, '#142035'],
  panel: ['#293C58', colors.card],
  card: ['#2A3B55', colors.card],
  primary: ['#89AAFF', '#6E96F6'],
  secondary: ['#2B3E5A', colors.card],
};
export const controls = { touchTarget: 48, height: 52, radius: 12, labelSize: 16, compactLabelSize: 14 };
export const deadlineWarningMs = 24 * 60 * 60 * 1000;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const typography = {
  page: { fontSize: 26, fontWeight: '800' },
  section: { fontSize: 20, fontWeight: '700' },
  label: { fontSize: 16, fontWeight: '600' },
  detail: { fontSize: 14 },
  metric: { fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
};

export const surfaces = {
  card: { backgroundColor: colors.card, borderRadius: 16 },
};
