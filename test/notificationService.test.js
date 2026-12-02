jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const { getPool } = require('../server/db');
const {
  NotificationServiceError,
  createAssignmentNotification,
  createDueSoonReminders,
  getPreferences,
  updatePreferences,
} = require('../server/services/notificationService');

describe('notification service', () => {
  afterEach(() => jest.resetAllMocks());

  test('returns safe default preferences when none are stored', async () => {
    getPool.mockReturnValue({ query: jest.fn().mockResolvedValue({ rows: [] }) });

    await expect(getPreferences('user-1')).resolves.toEqual({
      assignmentEnabled: true,
      dueSoonEnabled: true,
      dueSoonMinutes: 60,
    });
  });

  test('validates and stores merged notification preferences', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ assignmentEnabled: false, dueSoonEnabled: true, dueSoonMinutes: 30 }],
      });
    getPool.mockReturnValue({ query });

    await expect(updatePreferences('user-1', { assignmentEnabled: false, dueSoonMinutes: 30 })).resolves.toEqual({
      assignmentEnabled: false,
      dueSoonEnabled: true,
      dueSoonMinutes: 30,
    });
    expect(query.mock.calls[1][0]).toMatch(/ON CONFLICT \(user_id\) DO UPDATE/);
  });

  test('rejects invalid reminder windows', async () => {
    await expect(updatePreferences('user-1', { dueSoonMinutes: 0 })).rejects.toBeInstanceOf(
      NotificationServiceError,
    );
    expect(getPool).not.toHaveBeenCalled();
  });

  test('creates assignment reminders only when an instance is newly assigned', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [{ id: 'notice-1' }] });

    await expect(createAssignmentNotification({ query }, {
      id: 'instance-1', assigneeId: 'user-1', title: 'Dishes', dueDate: '2026-12-02',
    })).resolves.toEqual({ id: 'notice-1' });
    expect(query.mock.calls[0][0]).toMatch(/ON CONFLICT \(user_id, chore_instance_id, type\)/);
  });

  test('generates due-soon reminders only for the requested user', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    getPool.mockReturnValue({ query });

    await expect(createDueSoonReminders('user-1')).resolves.toEqual([]);
    expect(query.mock.calls[0][1]).toEqual(['user-1']);
    expect(query.mock.calls[0][0]).toMatch(/ci\.assignee_id = \$1/);
    expect(query.mock.calls[0][0]).toMatch(/ON CONFLICT \(user_id, chore_instance_id, type\)/);
  });
});
