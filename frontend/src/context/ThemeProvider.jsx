import {
  useCallback,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { ThemeContext } from './ThemeContext';

const storageKey = 'choremate.theme';
const validPreferences = ['light', 'dark', 'system'];

function readPreference() {
  try {
    const saved = window.localStorage.getItem(storageKey);
    return validPreferences.includes(saved) ? saved : 'light';
  } catch {
    return 'light';
  }
}

function subscribeToSystemTheme(callback) {
  if (!window.matchMedia) return () => {};

  const query = window.matchMedia('(prefers-color-scheme: dark)');
  query.addEventListener('change', callback);

  return () => query.removeEventListener('change', callback);
}

function getSystemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export default function ThemeProvider({ children }) {
  const [preference, updatePreference] = useState(readPreference);
  const [storageError, setStorageError] = useState('');
  const systemIsDark = useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemTheme,
    () => false,
  );

  const resolvedTheme =
    preference === 'system' ? (systemIsDark ? 'dark' : 'light') : preference;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const setPreference = useCallback((nextPreference) => {
    if (!validPreferences.includes(nextPreference)) return;

    updatePreference(nextPreference);

    try {
      window.localStorage.setItem(storageKey, nextPreference);
      setStorageError('');
    } catch {
      setStorageError(
        'Theme changed, but this browser could not save your preference.',
      );
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, setPreference, storageError }}>
      {children}
    </ThemeContext.Provider>
  );
}
