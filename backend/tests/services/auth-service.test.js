/* eslint-env jest */
const { AuthService } = require('../../src/services/auth.service');
const { Guest } = require('../../src/domain/guest.entity');
const { Repository } = require('../../src/shared/repository');

class FakeGuestRepo extends Repository {
  constructor(guests = []) {
    super();
    this.guests = guests;
  }

  async findById(id) {
    return this.guests.find((g) => g.id === id) || null;
  }
}

describe('AuthService', () => {
  const env = {
    JWT_SECRET_KEY: 'test-access-secret',
    JWT_ACCESS_TOKEN_EXPIRES: '1h',
    JWT_REFRESH_TOKEN_SECRET_KEY: 'test-refresh-secret',
    JWT_REFRESH_TOKEN_EXPIRES: '7d'
  };

  test('issues and verifies JWT tokens with { id } payload', async () => {
    const guest = new Guest({
      id: 'user-1',
      userName: 'ansika',
      fullName: 'Ansika Singh',
      email: 'ansika@example.com',
      role: 'admin'
    });
    const auth = new AuthService({
      guestRepository: new FakeGuestRepo([guest]),
      env
    });

    const { accessToken, refreshToken } = auth.issueTokens('user-1');
    expect(auth.verifyAccessToken(accessToken).id).toBe('user-1');
    expect(auth.verifyRefreshToken(refreshToken).id).toBe('user-1');

    const loaded = await auth.getAuthenticatedGuest(accessToken);
    expect(loaded.id).toBe('user-1');
    expect(auth.hasRole(loaded, ['admin'])).toBe(true);
    expect(auth.hasRole(loaded, ['user'])).toBe(false);
  });

  test('hashes and verifies passwords', async () => {
    const auth = new AuthService({ env });
    const hash = await auth.hashPassword('Secret123!');
    expect(await auth.verifyPassword('Secret123!', hash)).toBe(true);
    expect(await auth.verifyPassword('WrongPass', hash)).toBe(false);
  });
});
