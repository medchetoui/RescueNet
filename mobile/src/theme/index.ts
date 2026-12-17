export const colors = {
  // Identité RescueNet (marine profond, rouge alerte, orange avertissement, vert validé)
  navy: '#0F2342',
  navyDark: '#09162B',
  navyLight: '#1E3A66',
  navySoft: '#EBF0F7',

  danger: '#C62828',
  dangerDark: '#8E0000',
  dangerSoft: '#FDECEC',

  warning: '#D97706',
  warningSoft: '#FEF3C7',

  success: '#15803D',
  successSoft: '#DCFCE7',

  info: '#1D4ED8',
  infoSoft: '#DBEAFE',

  background: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  border: '#CBD5E1',
  borderLight: '#E2E8F0',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textOnDark: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  title: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: colors.textPrimary,
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 17,
    fontWeight: '600' as const,
    color: colors.textPrimary,
    lineHeight: 23,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: colors.textPrimary,
    lineHeight: 20,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
} as const;
