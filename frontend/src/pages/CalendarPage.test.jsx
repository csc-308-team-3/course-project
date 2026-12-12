import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import CalendarPage from './CalendarPage';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({}) }));
vi.mock('../context/HouseholdContext', () => ({
  useHousehold: () => ({
    household: { id: 'household-id', name: 'Test House' },
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

test('keeps the full roster when filtering chores and changing months', async () => {
  const members = [
    { id: 'sam', name: 'Sam' },
    { id: 'alex', name: 'Alex' },
    { id: 'jordan', name: 'Jordan' },
  ];
  const requests = [];
  const fetchMock = vi.fn(async (input) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/leaderboard')) {
      return Response.json({ members });
    }

    const startDate = url.searchParams.get('startDate');
    const roommateId = url.searchParams.get('roommateId');
    requests.push({ startDate, roommateId });
    const chores = [
      {
        id: 'dishes',
        title: 'Wash dishes',
        assigneeId: 'alex',
        assigneeName: 'Alex',
      },
      {
        id: 'trash',
        title: 'Take out trash',
        assigneeId: 'sam',
        assigneeName: 'Sam',
      },
    ];

    return Response.json({
      chores: chores
        .filter((chore) => !roommateId || chore.assigneeId === roommateId)
        .map((chore) => ({ ...chore, dueDate: startDate })),
    });
  });
  vi.stubGlobal('fetch', fetchMock);

  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <CalendarPage />
    </MemoryRouter>,
  );
  const filter = screen.getByRole('combobox', { name: 'Show' });
  const expectFullRoster = () =>
    expect(
      within(filter)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Everyone', 'Alex', 'Jordan', 'Sam']);

  await within(filter).findByRole('option', { name: 'Jordan' });
  expectFullRoster();
  expect(
    await screen.findByRole('link', { name: 'Wash dishes' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Take out trash' }),
  ).toBeInTheDocument();

  await user.selectOptions(filter, 'alex');
  expect(
    await screen.findByRole('link', { name: 'Wash dishes' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Take out trash' })).toBeNull();
  expectFullRoster();

  await user.selectOptions(filter, 'sam');
  expect(
    await screen.findByRole('link', { name: 'Take out trash' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Wash dishes' })).toBeNull();
  expectFullRoster();

  await user.selectOptions(filter, 'jordan');
  await waitFor(() =>
    expect(screen.queryByText('Loading calendar...')).toBeNull(),
  );
  expect(screen.queryByRole('link', { name: 'Wash dishes' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Take out trash' })).toBeNull();
  expectFullRoster();

  await user.click(screen.getByRole('button', { name: 'Show next month' }));
  await waitFor(() =>
    expect(requests.at(-1)).toMatchObject({ roommateId: 'jordan' }),
  );
  expect(requests.at(-1).startDate).not.toBe(requests[0].startDate);
  expect(filter).toHaveValue('jordan');
  expectFullRoster();

  await user.selectOptions(filter, '');
  expect(
    await screen.findByRole('link', { name: 'Wash dishes' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Take out trash' }),
  ).toBeInTheDocument();
  expectFullRoster();
  expect(
    fetchMock.mock.calls.filter(([input]) => input.endsWith('/leaderboard')),
  ).toHaveLength(1);
});
