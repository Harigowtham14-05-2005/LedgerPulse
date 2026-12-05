export const COLORS = {
  // Brand & Hero
  navy: '#0B132B',
  navyMid: '#1C2541',
  primary: '#2563EB',
  primaryLight: '#EFF6FF',
  primaryDark: '#1D4ED8',

  // Surfaces
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',

  // Text (WCAG AA compliant contrast on #FFFFFF and #F8FAFC)
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#4B5563',
  textInverse: '#FFFFFF',

  // Semantic
  emerald: '#10B981',
  emeraldLight: '#ECFDF5',
  amber: '#F59E0B',
  amberLight: '#FFFBEB',
  rose: '#EF4444',
  roseLight: '#FEF2F2',
  violet: '#7C3AED',
  violetLight: '#F5F3FF',

  // Tier accents
  personalAccent: '#2563EB',
  familyAccent: '#7C3AED',
  msmeAccent: '#0D9488',
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#0B132B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  },
} as const;

export const formatINR = (amount: number, showSign = false): string => {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toLocaleString('en-IN');
  if (showSign) {
    return `${amount >= 0 ? '+' : '-'}₹${formatted}`;
  }
  return `${amount < 0 ? '-' : ''}₹${formatted}`;
};
