import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import ThemeProvider from '../../context/ThemeProvider';
import ThemePreference from './ThemePreference';

let systemDark;
let listeners;

function showPreference() {
  return render(
    <ThemeProvider>
      <ThemePreference />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  systemDark = false;
  listeners = new Set();

  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return systemDark;
      },
      media: '(prefers-color-scheme: dark)',
      addEventListener: (_event, callback) => listeners.add(callback),
      removeEventListener: (_event, callback) => listeners.delete(callback),
    })),
  );
});

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test('defaults to Light even when the system prefers Dark', () => {
  systemDark = true;
  showPreference();

  expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveValue('light');
  expect(document.documentElement).toHaveAttribute('data-theme', 'light');
});

test('changes immediately and restores the saved choice after remounting', async () => {
  const user = userEvent.setup();
  const view = showPreference();

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Theme' }),
    'dark',
  );

  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(localStorage.getItem('choremate.theme')).toBe('dark');

  view.unmount();
  showPreference();

  expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveValue('dark');
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
});

test('System follows appearance changes while explicit Light ignores them', async () => {
  const user = userEvent.setup();
  showPreference();
  const control = screen.getByRole('combobox', { name: 'Theme' });

  await user.selectOptions(control, 'system');
  expect(document.documentElement).toHaveAttribute('data-theme', 'light');

  // Dispatch a DOM event so React Testing Library wraps the update in act.
  const target = document.createElement('button');
  target.addEventListener('click', () => {
    systemDark = true;
    listeners.forEach((listener) => listener());
  });
  fireEvent.click(target);

  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

  await user.selectOptions(control, 'light');
  expect(document.documentElement).toHaveAttribute('data-theme', 'light');
});

test('ignores invalid saved preferences', () => {
  localStorage.setItem('choremate.theme', 'invalid');
  showPreference();

  expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveValue('light');
});

test('remains usable when saving to browser storage fails', async () => {
  const user = userEvent.setup();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage unavailable');
  });

  showPreference();
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Theme' }),
    'dark',
  );

  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(screen.getByRole('status')).toHaveTextContent(
    'could not save your preference',
  );
});

test('the theme control is keyboard focusable', async () => {
  const user = userEvent.setup();
  showPreference();

  await user.tab();

  expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveFocus();
});
