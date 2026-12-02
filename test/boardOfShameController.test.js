jest.mock('../server/services/boardOfShameService', () => ({
  getBoardOfShame: jest.fn(),
}));

const boardOfShameService = require('../server/services/boardOfShameService');
const { getBoard } = require('../server/controllers/boardOfShameController');

const householdId = '11111111-1111-1111-1111-111111111111';
const otherHouseholdId = '99999999-9999-9999-9999-999999999999';
const userId = '22222222-2222-2222-2222-222222222222';

function createResponse() {
  const response = {};

  response.status = jest.fn().mockReturnValue(response);
  response.json = jest.fn().mockReturnValue(response);

  return response;
}

describe('board of shame controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns the household board for a member', async () => {
    const missedChores = [
      {
        choreInstanceId: '33333333-3333-3333-3333-333333333333',
        title: 'Take out the trash',
        userId,
        userName: 'Eran',
        missedAt: '2026-11-04T12:00:00.000Z',
        completedAt: null,
      },
    ];
    boardOfShameService.getBoardOfShame.mockResolvedValue(missedChores);

    const request = {
      user: { id: userId, householdId },
      params: { householdId },
    };
    const response = createResponse();

    await getBoard(request, response);

    expect(boardOfShameService.getBoardOfShame).toHaveBeenCalledWith(
      householdId,
    );
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ householdId, missedChores });
  });

  test('returns an empty board when nobody has missed a chore', async () => {
    boardOfShameService.getBoardOfShame.mockResolvedValue([]);

    const request = {
      user: { id: userId, householdId },
      params: { householdId },
    };
    const response = createResponse();

    await getBoard(request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      householdId,
      missedChores: [],
    });
  });

  test('rejects a request with no logged-in user', async () => {
    const request = { params: { householdId } };
    const response = createResponse();

    await getBoard(request, response);

    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith({
      error: 'Authentication is required.',
    });
  });

  test("rejects a user asking for another household's board", async () => {
    const request = {
      user: { id: userId, householdId: otherHouseholdId },
      params: { householdId },
    };
    const response = createResponse();

    await getBoard(request, response);

    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
    expect(response.json).toHaveBeenCalledWith({
      error: 'You are not a member of this household.',
    });
  });

  test('rejects a user who is not in any household', async () => {
    const request = { user: { id: userId }, params: { householdId } };
    const response = createResponse();

    await getBoard(request, response);

    expect(boardOfShameService.getBoardOfShame).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
  });

  test('returns 500 when the service fails', async () => {
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    boardOfShameService.getBoardOfShame.mockRejectedValue(new Error('db down'));

    const request = {
      user: { id: userId, householdId },
      params: { householdId },
    };
    const response = createResponse();

    await getBoard(request, response);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: 'Unable to load the board of shame.',
    });
    consoleError.mockRestore();
  });
});
