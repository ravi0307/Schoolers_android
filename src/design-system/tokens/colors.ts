/**
 * Schoolers colour tokens, ported from the web frontend's
 * src/styles/tokens.css so the Android app keeps the same navy/teal identity.
 */
export const colors = {
  // Brand
  primary: '#104863',
  primaryLight: '#d7e8f0',
  primaryDark: '#0b3a50',
  secondary: '#315e73',
  accent: '#8be0e9',
  journeyAccent: '#5222dc',

  // Status
  success: '#176b49',
  successLight: '#d9f2e5',
  successDark: '#0f5132',
  warning: '#805100',
  warningSurface: '#fffbeb',
  warningBorder: '#b7791f',
  warningText: '#713f12',
  danger: '#9e302c',
  dangerStrong: '#8f2b23',
  dangerBorder: '#e5b3ad',
  errorLight: '#fbe3e1',
  errorDark: '#7a1f1b',
  infoLight: '#dceef7',
  infoDark: '#0b4f6c',

  // Neutrals
  white: '#ffffff',
  neutral0: '#ffffff',
  neutral50: '#f7fafb',
  neutral100: '#eaf1f4',
  neutral200: '#d5e0e5',
  neutral300: '#bacbd3',
  neutral500: '#687e8a',
  neutral600: '#536a77',
  neutral700: '#3e5664',
  neutral900: '#142c3b',

  // Surfaces & text
  background: '#071c2f',
  surface: '#edf4f7',
  surfaceRaised: '#f8fbfc',
  card: '#ffffff',
  text: '#142c3b',
  textMuted: '#536a77',
  textSubtle: '#687e8a',
  textOnDark: '#f4f8fa',
  textMutedOnDark: '#c2d3dc',
  border: '#bacbd3',
  borderOnDark: '#536a77',
  borderSoft: '#d5e0e5',
  inputBg: '#ffffff',
  inputBorder: '#687e8a',
  focus: '#126a9a',
  focusOnDark: '#8be0e9',

  // Overlays
  overlay: 'rgba(7, 28, 47, 0.72)',
  overlayStrong: 'rgba(7, 28, 47, 0.82)',
  overlaySoft: 'rgba(7, 28, 47, 0.55)',
  backdrop: 'rgba(0, 0, 0, 0.55)',

  // On-dark ghost controls (shell chrome)
  ghostBorderOnDark: 'rgba(255, 255, 255, 0.55)',
  ghostSurfaceOnDark: 'rgba(255, 255, 255, 0.06)',
  ghostHoverOnDark: 'rgba(255, 255, 255, 0.12)',
} as const;

export type ColorToken = keyof typeof colors;
