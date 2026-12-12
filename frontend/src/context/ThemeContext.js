import { createContext, useContext } from 'react';

export const ThemeContext = createContext({
  preference: 'light',
  setPreference: () => {},
  storageError: '',
});

export function useTheme() {
  return useContext(ThemeContext);
}
