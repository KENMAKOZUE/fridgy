import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';

describe('AuthController.me', () => {
  it('returns the current database profile rather than stale JWT fields', async () => {
    const profile = {
      id: 'id',
      email: 'current@example.com',
      displayName: 'Amir',
      avatarUrl: null,
      createdAt: new Date(),
    };
    const users = { profile: vi.fn().mockResolvedValue(profile) };
    const controller = new AuthController(
      {} as AuthService,
      users as unknown as UsersService,
    );
    expect(
      await controller.me({ user: { id: 'id' } } as Parameters<
        typeof controller.me
      >[0]),
    ).toEqual(profile);
    expect(users.profile).toHaveBeenCalledWith('id');
  });
});
