export interface ThemeColors {
  // Identité RescueNet
  navy: string;
  navyDark: string;
  navyLight: string;
  navySoft: string;

  danger: string;
  dangerDark: string;
  dangerSoft: string;

  warning: string;
  warningSoft: string;

  success: string;
  successSoft: string;

  info: string;
  infoSoft: string;

  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceGlass: string;
  border: string;
  borderLight: string;
  borderTranslucent: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnDark: string;
  textOnAction: string;

  skeletonBase: string;
  skeletonHighlight: string;
  overlayBackdrop: string;
  glowPrimary: string;
  glowDanger: string;
}

export const lightColors: ThemeColors = {
  navy: '#0F2342',
  navyDark: '#09162B',
  navyLight: '#1E3A66',
  navySoft: '#EBF0F7',

  danger: '#DC2626',
  dangerDark: '#991B1B',
  dangerSoft: '#FEF2F2',

  warning: '#D97706',
  warningSoft: '#FFFBEB',

  success: '#16A34A',
  successSoft: '#F0FDF4',

  info: '#2563EB',
  infoSoft: '#EFF6FF',

  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  surfaceGlass: 'rgba(255, 255, 255, 0.88)',
  border: '#CBD5E1',
  borderLight: '#E2E8F0',
  borderTranslucent: 'rgba(15, 35, 66, 0.08)',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textOnDark: '#FFFFFF',
  textOnAction: '#FFFFFF',

  skeletonBase: '#E2E8F0',
  skeletonHighlight: '#F1F5F9',
  overlayBackdrop: 'rgba(9, 22, 43, 0.6)',
  glowPrimary: 'rgba(15, 35, 66, 0.18)',
  glowDanger: 'rgba(220, 38, 38, 0.22)',
};

export const darkColors: ThemeColors = {
  navy: '#3B82F6',
  navyDark: '#0B1220',
  navyLight: '#1E293B',
  navySoft: 'rgba(59, 130, 246, 0.16)',

  danger: '#F87171',
  dangerDark: '#FCA5A5',
  dangerSoft: 'rgba(239, 68, 68, 0.16)',

  warning: '#FBBF24',
  warningSoft: 'rgba(245, 158, 11, 0.16)',

  success: '#4ADE80',
  successSoft: 'rgba(34, 197, 94, 0.16)',

  info: '#60A5FA',
  infoSoft: 'rgba(59, 130, 246, 0.18)',

  background: '#090F1A',
  surface: '#111827',
  surfaceAlt: '#162032',
  surfaceGlass: 'rgba(17, 24, 39, 0.88)',
  border: '#334155',
  borderLight: '#1E293B',
  borderTranslucent: 'rgba(255, 255, 255, 0.09)',

  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textOnAction: '#090F1A',
  textOnDark: '#FFFFFF',

  skeletonBase: '#1E293B',
  skeletonHighlight: '#334155',
  overlayBackdrop: 'rgba(2, 6, 23, 0.78)',
  glowPrimary: 'rgba(59, 130, 246, 0.28)',
  glowDanger: 'rgba(248, 113, 113, 0.25)',
};

// Export rétrocompatible pour les écrans existants
export const colors = lightColors;

// Grille cohérente 8px (avec micro-pas 4px)
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const motion = {
  fast: 150,
  normal: 260,
  slow: 420,
  spring: {
    damping: 18,
    stiffness: 220,
    mass: 0.9,
  },
} as const;

export const typography = {
  display: {
    fontSize: 28,
    fontWeight: '800' as const,
    color: lightColors.textPrimary,
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  title: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: lightColors.textPrimary,
    letterSpacing: -0.35,
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 17,
    fontWeight: '600' as const,
    color: lightColors.textPrimary,
    letterSpacing: -0.15,
    lineHeight: 23,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    color: lightColors.textPrimary,
    lineHeight: 22,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    color: lightColors.textSecondary,
    lineHeight: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: lightColors.textPrimary,
    lineHeight: 18,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#09162B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
  },
  elevated: {
    shadowColor: '#09162B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 6,
  },
  buttonGlow: {
    shadowColor: '#0F2342',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
} as const;
