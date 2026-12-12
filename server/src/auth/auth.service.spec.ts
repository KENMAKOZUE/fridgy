import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';
import { JwtService } from '@nestjs/jwt';
import { MailService } from '../mail/mail.service.js';
import { Repository } from 'typeorm';
import { RevokedToken } from '../database/entities/revoked-token.entity.js';
import { PasswordResetToken } from '../database/entities/password-reset-token.entity.js';

describe('AuthService session versions', () => {
  const findById = vi.fn();
  const service = new AuthService(
    { findById } as unknown as UsersService,
    {} as JwtService,
    {} as MailService,
    {} as Repository<RevokedToken>,
    {} as Repository<PasswordResetToken>,
  );
  beforeEach(() => {
    findById.mockResolvedValue({
      tokenVersion: 1,
      passwordChangeSessionId: 'current',
    });
  });
  it('rejects older sessions but preserves the password-changing session', async () => {
    expect(await service.isSessionValid('id', 0, 'other')).toBe(false);
    expect(await service.isSessionValid('id', 0, 'current')).toBe(true);
    expect(await service.isSessionValid('id', 1, 'new-login')).toBe(true);
    expect(await service.isSessionValid('id', 2, 'current')).toBe(false);
  });
  it('supports legacy version-zero tokens until password change', async () => {
    expect(await service.isSessionValid('id', undefined, 'other')).toBe(false);
    findById.mockResolvedValue({ tokenVersion: 0 });
    expect(await service.isSessionValid('id', undefined, 'other')).toBe(true);
  });
  it('rejects missing users and invalid versions', async () => {
    for (const version of [-1, 1.5, '1', null])
      expect(await service.isSessionValid('id', version, 'current')).toBe(
        false,
      );
    findById.mockResolvedValue(null);
    expect(await service.isSessionValid('id', 1, 'current')).toBe(false);
  });
});
