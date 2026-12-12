import { useId } from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemePreference() {
  const id = useId();
  const { preference, setPreference, storageError } = useTheme();

  return (
    <div className="theme-preference">
      <label htmlFor={id}>Theme</label>
      <select
        id={id}
        value={preference}
        onChange={(event) => setPreference(event.target.value)}
        aria-describedby={`${id}-description`}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
      <p id={`${id}-description`}>
        System follows your device’s appearance. Your choice is saved in this
        browser.
      </p>
      {storageError && <p role="status">{storageError}</p>}
    </div>
  );
}
