import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { getProfile, updateProfile } from '../services/profile';
import ProfilePage from './ProfilePage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ setUser: vi.fn() }),
}));

vi.mock('../context/HouseholdContext', () => ({
  useHousehold: () => ({ hasHousehold: true }),
}));

vi.mock('../services/profile', () => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}));

test('shows earned and locked awards before and after saving account details', async () => {
  const profile = {
    name: 'Avery',
    email: 'avery@example.com',
    household: { id: 'house-1', name: 'House A' },
    completedChoreCount: 4,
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
  const user = userEvent.setup();

  render(
    <MemoryRouter initialEntries={['/profile']}>
      <ProfilePage />
    </MemoryRouter>,
  );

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
