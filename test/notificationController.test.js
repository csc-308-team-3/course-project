jest.mock('../server/services/notificationService', () => ({
  NotificationServiceError: class NotificationServiceError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  },
  createDueSoonReminders: jest.fn(),
  getPreferences: jest.fn(),
  updatePreferences: jest.fn(),
}));

const notificationService = require('../server/services/notificationService');
const controller = require('../server/controllers/notificationController');

function response() {
  const result = {};
  result.status = jest.fn().mockReturnValue(result);
  result.json = jest.fn().mockReturnValue(result);
  return result;
}

describe('notification controller', () => {
  afterEach(() => jest.resetAllMocks());

  test('returns the signed-in user preferences', async () => {
    notificationService.getPreferences.mockResolvedValue({
      assignmentEnabled: true,
    });
    const result = response();
    await controller.getPreferences({ user: { id: 'user-1' } }, result);

    expect(notificationService.getPreferences).toHaveBeenCalledWith('user-1');
    expect(result.status).toHaveBeenCalledWith(200);
  });

  test('passes only the signed-in user to due-soon reminder generation', async () => {
    notificationService.createDueSoonReminders.mockResolvedValue([]);
    const result = response();
    await controller.createDueSoonReminders({ user: { id: 'user-1' } }, result);

    expect(notificationService.createDueSoonReminders).toHaveBeenCalledWith(
      'user-1',
    );
    expect(result.status).toHaveBeenCalledWith(201);
  });

  test('returns validation errors from preference updates', async () => {
    notificationService.updatePreferences.mockRejectedValue(
      new notificationService.NotificationServiceError(
        400,
        'Invalid preference.',
      ),
    );
    const result = response();
    await controller.updatePreferences(
      { user: { id: 'user-1' }, body: {} },
      result,
    );

    expect(result.status).toHaveBeenCalledWith(400);
    expect(result.json).toHaveBeenCalledWith({ error: 'Invalid preference.' });
  });
});
