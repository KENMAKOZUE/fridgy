import { updateUserSchema } from './update-user.dto.js';
import { changePasswordSchema } from './change-password.dto.js';

describe('profile validation', () => {
  it('trims names and accepts null and an omitted name', () => {
    expect(updateUserSchema.parse({ displayName: '  Amir  ' })).toEqual({
      displayName: 'Amir',
    });
    expect(updateUserSchema.parse({ displayName: null })).toEqual({
      displayName: null,
    });
    expect(updateUserSchema.parse({})).toEqual({});
  });
  it.each(['', '   ', 'a', 'a'.repeat(101), 42])(
    'rejects invalid name %s',
    (displayName) => {
      expect(updateUserSchema.safeParse({ displayName }).success).toBe(false);
    },
  );
  it('rejects unknown fields and allows both name length boundaries', () => {
    expect(
      updateUserSchema.safeParse({ email: 'changed@example.com' }).success,
    ).toBe(false);
    for (const length of [2, 100])
      expect(
        updateUserSchema.safeParse({ displayName: 'a'.repeat(length) }).success,
      ).toBe(true);
  });
  it.each(['short', ' '.repeat(8), 'a'.repeat(129)])(
    'rejects invalid new password',
    (newPassword) => {
      expect(
        changePasswordSchema.safeParse({
          currentPassword: 'old-password',
          newPassword,
        }).success,
      ).toBe(false);
    },
  );
  it('rejects password mass assignment', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'old-password',
        newPassword: 'new-password',
        tokenVersion: 0,
      }).success,
    ).toBe(false);
  });
});
