import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import WeekSelector from './WeekSelector';

function Harness() {
  const [week, setWeek] = useState('2026-12-28');

  return (
    <>
      <WeekSelector selectedWeek={week} onChange={setWeek} />
      <output aria-label="Selected Monday">{week}</output>
      <button type="button">Outside</button>
    </>
  );
}

test('selects a future week across a year boundary and restores it on reopen', async () => {
  const user = userEvent.setup();
  render(<Harness />);

  await user.click(screen.getByRole('button', { name: /Choose a week/ }));

  expect(screen.getByRole('option', { selected: true })).toHaveTextContent(
    'Dec 28, 2026',
  );

  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');

  expect(screen.getByLabelText('Selected Monday')).toHaveTextContent(
    '2027-01-18',
  );
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Choose a week/ }));

  expect(screen.getByRole('option', { selected: true })).toHaveTextContent(
    'Jan 18, 2027',
  );
});

test('keyboard navigation extends beyond the initial range in both directions', async () => {
  const user = userEvent.setup();
  render(<Harness />);

  await user.click(screen.getByRole('button', { name: /Choose a week/ }));
  await user.keyboard('{PageDown}{PageDown}{Enter}');

  expect(screen.getByLabelText('Selected Monday')).toHaveTextContent(
    '2027-06-14',
  );

  await user.click(screen.getByRole('button', { name: /Choose a week/ }));
  await user.keyboard('{PageUp}{PageUp}{PageUp}{Enter}');

  expect(screen.getByLabelText('Selected Monday')).toHaveTextContent(
    '2026-10-05',
  );
});

test('Escape closes without changing the selection and restores focus', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const trigger = screen.getByRole('button', { name: /Choose a week/ });

  trigger.focus();
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('listbox')).toHaveFocus();

  await user.keyboard('{ArrowDown}{Escape}');

  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(screen.getByLabelText('Selected Monday')).toHaveTextContent(
    '2026-12-28',
  );
});

test('clicking outside closes the list', async () => {
  const user = userEvent.setup();
  render(<Harness />);

  await user.click(screen.getByRole('button', { name: /Choose a week/ }));
  await user.click(screen.getByRole('button', { name: 'Outside' }));

  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

test.each(['earlier', 'later'])(
  'scrolling loads %s weeks that can be selected',
  async (direction) => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole('button', { name: /Choose a week/ }));
    const list = screen.getByRole('listbox');

    Object.defineProperties(list, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 1000 },
    });

    fireEvent.scroll(list, {
      target: { scrollTop: direction === 'earlier' ? 0 : 800 },
    });

    const label = direction === 'earlier' ? /Aug 10, 2026/ : /May 3, 2027/;
    await user.click(screen.getByRole('option', { name: label }));

    expect(screen.getByLabelText('Selected Monday')).toHaveTextContent(
      direction === 'earlier' ? '2026-08-10' : '2027-05-03',
    );
  },
);

test('opening reveals the selected option in the scroll viewport', async () => {
  const user = userEvent.setup();
  const scrollIntoView = vi.fn();
  const original = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollIntoView',
  );

  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scrollIntoView,
  });

  try {
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /Choose a week/ }));

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  } finally {
    if (original) {
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
    } else {
      delete HTMLElement.prototype.scrollIntoView;
    }
  }
});
