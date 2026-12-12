import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import * as argon2 from 'argon2';
import sharp from 'sharp';
import { User } from '../database/entities/index.js';
import { StorageService } from '../storage/storage.service.js';
import { UsersService } from './users.service.js';

const id = '11111111-1111-4111-8111-111111111111';
let passwordHash: string;
beforeAll(async () => {
  passwordHash = await argon2.hash('old-password');
});

describe('UsersService', () => {
  let service: UsersService;
  let user: User;
  const manager = { findOne: vi.fn(), update: vi.fn() };
  const repo = {
    findOne: vi.fn(),
    update: vi.fn(),
    manager: { transaction: vi.fn() },
  };
  const storage = {
    publicUrl: vi.fn((key: string) => `/uploads/${key}`),
    saveAvatar: vi.fn(),
    delete: vi.fn(),
  };
  beforeEach(() => {
    vi.clearAllMocks();
    user = {
      id,
      email: 'amir@example.com',
      displayName: 'Amir',
      avatarPath: null,
      passwordHash,
      tokenVersion: 0,
      createdAt: new Date(),
    } as User;
    repo.findOne.mockResolvedValue(user);
    repo.update.mockResolvedValue({ affected: 1 });
    manager.findOne.mockResolvedValue(user);
    repo.manager.transaction.mockImplementation((fn) => fn(manager));
    storage.saveAvatar.mockResolvedValue(`avatars/${id}.jpg`);
    service = new UsersService(
      repo as unknown as Repository<User>,
      storage as unknown as StorageService,
    );
  });
  it('updates supplied displayName and returns the fresh user', async () => {
    expect(await service.update(id, { displayName: 'New name' })).toBe(user);
    expect(repo.update).toHaveBeenCalledWith(id, { displayName: 'New name' });
  });
  it('clears displayName with null', async () => {
    await service.update(id, { displayName: null });
    expect(repo.update).toHaveBeenCalledWith(id, { displayName: null });
  });
  it('accepts an empty patch without writing', async () => {
    await service.update(id, {});
    expect(repo.update).not.toHaveBeenCalled();
  });
  it('returns 404 for a missing user', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.update(id, {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    repo.update.mockResolvedValue({ affected: 0 });
    await expect(
      service.update(id, { displayName: 'Amir' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('rejects wrong current password with 400, without writing', async () => {
    const error = await service
      .changePassword(
        id,
        { currentPassword: 'wrong', newPassword: 'new-password' },
        'session',
      )
      .catch((e) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.getStatus()).toBe(400);
    expect(error.message).toBe('Current password is incorrect');
    expect(repo.update).not.toHaveBeenCalled();
  });
  it('rejects the same password without writing', async () => {
    await expect(
      service.changePassword(
        id,
        { currentPassword: 'old-password', newPassword: 'old-password' },
        'session',
      ),
    ).rejects.toThrow('New password must differ');
    expect(repo.update).not.toHaveBeenCalled();
  });
  it('hashes the new password and revokes other sessions atomically', async () => {
    await expect(
      service.changePassword(
        id,
        { currentPassword: 'old-password', newPassword: 'new-password' },
        'session',
      ),
    ).resolves.toEqual({ message: 'Password changed successfully' });
    const [criteria, data] = repo.update.mock.calls[0];
    expect(criteria).toEqual({ id, passwordHash, tokenVersion: 0 });
    expect(await argon2.verify(data.passwordHash, 'new-password')).toBe(true);
    expect(data.passwordChangeSessionId).toBe('session');
    expect(data.tokenVersion()).toBe('token_version + 1');
  });
  it('does not overwrite a concurrent password change', async () => {
    repo.update.mockResolvedValue({ affected: 0 });
    await expect(
      service.changePassword(
        id,
        { currentPassword: 'old-password', newPassword: 'new-password' },
        'session',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('returns only public profile fields', async () => {
    expect(await service.profile(id)).toEqual({
      id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: null,
      createdAt: user.createdAt,
    });
  });
  it.each(['jpeg', 'png', 'webp'] as const)(
    'converts %s avatars into real JPEG bytes',
    async (format) => {
      const buffer = await sharp({
        create: { width: 2, height: 2, channels: 3, background: '#ff0000' },
      })
        .toFormat(format)
        .toBuffer();
      const profile = await service.setAvatar(id, {
        buffer,
        mimetype: `image/${format}`,
      });
      expect(profile.avatarUrl).toBe(`/uploads/avatars/${id}.jpg`);
      expect(
        (await sharp(storage.saveAvatar.mock.calls[0][1]).metadata()).format,
      ).toBe('jpeg');
      expect(manager.update).toHaveBeenCalledWith(User, id, {
        avatarPath: `avatars/${id}.jpg`,
      });
    },
  );
  it('rejects missing, disallowed, oversized and corrupt avatars', async () => {
    for (const file of [
      undefined,
      { buffer: Buffer.from('gif'), mimetype: 'image/gif' },
      { buffer: Buffer.alloc(2 * 1024 * 1024 + 1), mimetype: 'image/jpeg' },
      { buffer: Buffer.from('bad'), mimetype: 'image/png' },
    ]) {
      await expect(service.setAvatar(id, file)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
    expect(storage.saveAvatar).not.toHaveBeenCalled();
  });
  it('rejects a MIME type that does not match the image', async () => {
    const buffer = await sharp({
      create: { width: 1, height: 1, channels: 3, background: 'white' },
    })
      .png()
      .toBuffer();
    await expect(
      service.setAvatar(id, { buffer, mimetype: 'image/jpeg' }),
    ).rejects.toThrow('Invalid avatar image');
  });
  it('deletes an avatar and returns a null URL', async () => {
    user.avatarPath = `avatars/${id}.jpg`;
    expect((await service.deleteAvatar(id)).avatarUrl).toBe(null);
    expect(storage.delete).toHaveBeenCalledWith(`avatars/${id}.jpg`);
    expect(manager.update).toHaveBeenCalledWith(User, id, { avatarPath: null });
  });
});
