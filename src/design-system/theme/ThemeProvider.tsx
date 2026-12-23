import React, {createContext, useContext, useMemo} from 'react';
import {
  colors,
  controls,
  layout,
  radii,
  shadows,
  spacing,
  typography,
} from '../tokens';

export const theme = {
  colors,
  spacing,
  radii,
  controls,
  layout,
  shadows,
  typography,
} as const;

export type AppTheme = typeof theme;

const ThemeContext = createContext<AppTheme>(theme);

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const value = useMemo(() => theme, []);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}
