import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useHousehold } from '../context/HouseholdContext';
import { getProfile, updateProfile } from '../services/profile';
import ProfilePage from './ProfilePage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ setUser: vi.fn() }),
}));

vi.mock('../context/HouseholdContext', () => ({
  useHousehold: vi.fn(),
}));

vi.mock('../services/profile', () => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}));

const profileDetails = {
  name: 'Avery',
  email: 'avery@example.com',
  household: { id: 'house-1', name: 'House A' },
  completedChoreCount: 4,
};

beforeEach(() => {
  vi.resetAllMocks();
  getProfile.mockResolvedValue({ profile: profileDetails });
  useHousehold.mockReturnValue({
    hasHousehold: true,
    household: { ...profileDetails.household, members: ['avery', 'sam'] },
  });
});

afterEach(() => vi.unstubAllGlobals());

function showProfile() {
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/no-household" element={<h1>No household yet</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

test('shows earned and locked awards before and after saving account details', async () => {
  const profile = {
    ...profileDetails,
    awards: [
      {
        id: 'first-chore',
        name: 'The First of Many',
        description: 'Complete your first chore.',
        unlocked: true,
      },
      {
        id: 'ten-chores',
        name: 'Helping Hand',
        description: 'Complete 10 chores.',
        unlocked: false,
        progress: { current: 4, target: 10 },
      },
    ],
  };
  getProfile.mockResolvedValue({ profile });
  updateProfile.mockResolvedValue({ profile: { ...profile, name: 'Alex' } });
  const user = showProfile();

  const awards = await screen.findByRole('complementary', {
    name: 'Chore awards',
  });
  const [firstChore, tenChores] = within(awards).getAllByRole('listitem');
  expect(within(firstChore).getByText('The First of Many')).toBeVisible();
  expect(within(firstChore).getByText('Earned')).toBeVisible();
  expect(within(tenChores).getByText('Helping Hand')).toBeVisible();
  expect(within(tenChores).getByText('Locked')).toBeVisible();
  expect(within(tenChores).getByText('Complete 10 chores.')).toBeVisible();
  expect(within(tenChores).getByText('4 of 10 chores')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Edit profile' }));
  const nameInput = screen.getByRole('textbox', { name: 'Name' });
  await user.clear(nameInput);
  await user.type(nameInput, 'Alex');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('heading', { name: 'Alex' })).toBeVisible();
  expect(within(awards).getByText('Earned')).toBeVisible();
  expect(within(awards).getByText('Locked')).toBeVisible();
});

test('reports a profile load failure', async () => {
  getProfile.mockRejectedValueOnce(new Error('Profile service unavailable'));
  showProfile();
  expect(screen.getByText(/Loading profile/)).toBeVisible();
  expect(await screen.findByText('Profile service unavailable')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Edit profile' }),
  ).not.toBeInTheDocument();
});

test('keeps the saved account details after cancelling a failed edit', async () => {
  updateProfile.mockRejectedValueOnce(new Error('Email already exists'));
  const user = showProfile();
  await user.click(await screen.findByRole('button', { name: 'Edit profile' }));
  const email = screen.getByRole('textbox', { name: 'Email' });
  await user.clear(email);
  await user.type(email, 'taken@example.com');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Email already exists')).toBeVisible();
  expect(email).toHaveValue('taken@example.com');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByText('Email already exists')).not.toBeInTheDocument();
  expect(screen.getByText('avery@example.com')).toBeVisible();
  expect(screen.getByText('Awards are currently unavailable.')).toBeVisible();
});

test('reports preference failures and saves an edited notification schedule', async () => {
  const preferences = {
    assignmentEnabled: true,
    dueSoonEnabled: true,
    dueSoonMinutes: 30,
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Preferences could not load' }), {
        status: 500,
      }),
    )
    .mockResolvedValueOnce(new Response(JSON.stringify({ preferences })))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Preferences could not save' }), {
        status: 500,
      }),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          preferences: {
            ...preferences,
            assignmentEnabled: false,
            dueSoonMinutes: 45,
          },
        }),
      ),
    );
  vi.stubGlobal('fetch', fetch);
  const user = showProfile();
  const open = await screen.findByRole('button', {
    name: /notification preferences/i,
  });
  await user.click(open);
  expect(await screen.findByText('Preferences could not load')).toBeVisible();
  await user.click(open);
  const assignments = await screen.findByRole('checkbox', {
    name: /new chore assignments/i,
  });
  await user.click(assignments);
  const dueSoon = screen.getByRole('checkbox', { name: /due soon/i });
  const minutes = screen.getByRole('spinbutton');
  await user.click(dueSoon);
  expect(minutes).toBeDisabled();
  await user.click(dueSoon);
  await user.clear(minutes);
  await user.type(minutes, '45');
  const save = screen.getByRole('button', { name: 'Save preferences' });
  await user.click(save);
  expect(await screen.findByText('Preferences could not save')).toBeVisible();
  await user.click(save);
  expect(
    screen.queryByRole('button', { name: 'Save preferences' }),
  ).not.toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/api\/notifications\/preferences$/),
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({
        ...preferences,
        assignmentEnabled: false,
        dueSoonMinutes: 45,
      }),
    }),
  );
});

test.each([
  {
    members: ['avery', 'sam'],
    title: 'Leave household?',
    confirm: 'Leave household',
  },
  {
    members: ['avery'],
    title: 'Delete household?',
    confirm: 'Delete household',
  },
])(
  'asks for confirmation before the $confirm action and handles retry',
  async ({ members, title, confirm }) => {
    const leaveHousehold = vi
      .fn()
      .mockRejectedValueOnce(new Error('Unable to leave'))
      .mockResolvedValueOnce();
    useHousehold.mockReturnValue({
      hasHousehold: true,
      household: { ...profileDetails.household, members },
      leaveHousehold,
    });
    const user = showProfile();
    const leave = await screen.findByRole('button', {
      name: /leave household/i,
    });
    await user.click(leave);
    const dialog = within(screen.getByRole('dialog', { name: title }));
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(leaveHousehold).not.toHaveBeenCalled();
    await user.click(leave);
    const reopened = within(screen.getByRole('dialog', { name: title }));
    await user.click(reopened.getByRole('button', { name: confirm }));
    expect(await reopened.findByText('Unable to leave')).toBeVisible();
    await user.click(reopened.getByRole('button', { name: confirm }));
    expect(
      await screen.findByRole('heading', { name: 'No household yet' }),
    ).toBeVisible();
  },
);

test('shows theme preferences alongside existing profile settings', async () => {
  showProfile();

  expect(await screen.findByRole('combobox', { name: 'Theme' })).toBeVisible();

  expect(
    screen.getByRole('button', { name: /Notification preferences/ }),
  ).toBeVisible();

  expect(screen.getByRole('button', { name: 'Edit profile' })).toBeVisible();
});
