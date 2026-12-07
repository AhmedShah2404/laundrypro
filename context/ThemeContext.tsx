import React, { createContext, useContext, useMemo, ReactNode } from 'react';

import { resolveTheme } from '@/lib/theme';

type ThemeContextValue = {
  theme: ReturnType<typeof resolveTheme>;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useMemo(() => resolveTheme(), []);

  return (
    <ThemeContext.Provider value={{ theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  // Backwards-friendly return: expose theme fields at top-level
  // so existing code can keep using `const { colors } = useTheme()`.
  return ctx.theme;
}
