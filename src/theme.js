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
  primaryPressed: '#4F7BE8',
  onPrimary: background,
};

export const switchTrackColors = { false: colors.border, true: colors.primary };
export const controls = { touchTarget: 48, height: 52, radius: 12, labelSize: 16, compactLabelSize: 14 };
export const deadlineWarningMs = 24 * 60 * 60 * 1000;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};
