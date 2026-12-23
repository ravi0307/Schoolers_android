/** Spacing, radii, control sizes and shadows ported from tokens.css. */
export const spacing = {
  space1: 4,
  space2: 8,
  space3: 12,
  space4: 16,
  space5: 20,
  space6: 24,
  space8: 32,
  space12: 48,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 999,
} as const;

export const controls = {
  compact: 36,
  default: 44,
  large: 48,
  hitSlop: 8,
} as const;

export const layout = {
  screenPadding: 16,
  headerHeight: 60,
  bottomNavHeight: 62,
  drawerWidth: 296,
} as const;

export const shadows = {
  sm: {
    shadowColor: '#071c2f',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#071c2f',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 5,
  },
  lg: {
    shadowColor: '#071c2f',
    shadowOffset: {width: 0, height: 16},
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 10,
  },
} as const;
