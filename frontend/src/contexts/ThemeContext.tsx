import { createContext, useContext, ReactNode } from 'react';

/**
 * The app has a single colour theme: the bright blue defined in index.css
 * (--primary). Per-user theme colours were removed; this context is kept so
 * existing useTheme() callers keep working.
 */
export type ThemeColor = 'blue';

interface ThemeContextType {
  currentTheme: ThemeColor;
  /** No-op: the theme colour can no longer be changed */
  setTheme: (theme: ThemeColor) => void;
}

const value: ThemeContextType = { currentTheme: 'blue', setTheme: () => {} };

const ThemeContext = createContext<ThemeContextType>(value);

export const ThemeProvider = ({ children }: { children: ReactNode }) => (
  <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
);

export const useTheme = () => useContext(ThemeContext);
