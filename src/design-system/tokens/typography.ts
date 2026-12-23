/** Typography scale ported from tokens.css (Inter, page/section/body/meta). */
export const typography = {
  fontFamily: {
    sans: 'Inter',
    // React Native falls back to the platform sans-serif when a bundled font
    // is not registered; keep the same stack intent as the web tokens.
    fallback: undefined as string | undefined,
  },
  sizes: {
    pageTitle: 26,
    sectionTitle: 19,
    cardTitle: 17,
    body: 15,
    label: 13,
    table: 13,
    meta: 12,
    button: 14,
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
  },
  lineHeights: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.65,
    body: 1.55,
    control: 1.35,
  },
  letterSpacing: {
    label: 0.5,
    tight: -0.2,
  },
} as const;
