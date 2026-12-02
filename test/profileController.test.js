jest.mock('../server/services/profileService', () => ({
  getProfileByUserId: jest.fn(),
  updateProfile: jest.fn(),
}));

const profileService = require('../server/services/profileService');
const {
  getProfile,
  updateProfile,
} = require('../server/controllers/profileController');

function response() {
  const result = {};
  result.status = jest.fn().mockReturnValue(result);
  result.json = jest.fn().mockReturnValue(result);
  return result;
}

describe('profile controller', () => {
  afterEach(() => jest.resetAllMocks());

  test('rejects a profile read without a session', async () => {
    const result = response();
    await getProfile({ session: {} }, result);

    expect(result.status).toHaveBeenCalledWith(401);
    expect(profileService.getProfileByUserId).not.toHaveBeenCalled();
  });

  test('returns a profile for the signed-in user', async () => {
    profileService.getProfileByUserId.mockResolvedValue({ id: 'user-1' });
    const result = response();

    await getProfile({ session: { userId: 'user-1' } }, result);

    expect(result.status).toHaveBeenCalledWith(200);
    expect(result.json).toHaveBeenCalledWith({ profile: { id: 'user-1' } });
  });

  test('validates profile updates before calling the service', async () => {
    const result = response();
    await updateProfile(
      { session: { userId: 'user-1' }, body: { email: 'not-an-email' } },
      result,
    );

    expect(result.status).toHaveBeenCalledWith(400);
    expect(profileService.updateProfile).not.toHaveBeenCalled();
  });

  test('normalizes an update and reports duplicate emails', async () => {
    const duplicate = new Error('duplicate');
    duplicate.code = '23505';
    profileService.updateProfile.mockRejectedValue(duplicate);
    const result = response();

    await updateProfile(
      {
        session: { userId: 'user-1' },
        body: { name: ' Avery ', email: 'AVERY@EXAMPLE.COM ' },
      },
      result,
    );

    expect(profileService.updateProfile).toHaveBeenCalledWith('user-1', {
      name: 'Avery',
      email: 'avery@example.com',
    });
    expect(result.status).toHaveBeenCalledWith(409);
  });
});
