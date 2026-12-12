import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../database/entities/index.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import { StorageService } from '../storage/storage.service.js';
import sharp from 'sharp';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly storage: StorageService,
  ) {}

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email },
    });
  }

  create(data: {
    email: string;
    passwordHash: string;
    displayName?: string;
  }): Promise<User> {
    const user = this.usersRepository.create({
      email: data.email,
      passwordHash: data.passwordHash,
      displayName: data.displayName ?? null,
    });

    return this.usersRepository.save(user);
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { id },
    });
  }

  async update(id: string, data: UpdateUserDto): Promise<User> {
    // Update only supplied profile fields, never a stale copy of credentials.
    if (data.displayName !== undefined) {
      const result = await this.usersRepository.update(id, {
        displayName: data.displayName,
      });
      if (!result.affected) throw new NotFoundException('User not found');
    }
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async profile(id: string) {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return this.toProfile(user);
  }

  toProfile(user: User) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarPath
        ? this.storage.publicUrl(user.avatarPath)
        : null,
      createdAt: user.createdAt,
    };
  }

  async setAvatar(id: string, file?: { buffer: Buffer; mimetype: string }) {
    const formats: Record<string, string> = {
      'image/jpeg': 'jpeg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    if (
      !file ||
      !Object.hasOwn(formats, file.mimetype) ||
      file.buffer.length > 2 * 1024 * 1024
    ) {
      throw new BadRequestException(
        'Avatar must be a JPEG, PNG or WebP image of at most 2 MB',
      );
    }
    let jpeg: Buffer;
    try {
      const image = sharp(file.buffer, {
        limitInputPixels: 25_000_000,
        failOn: 'warning',
      });
      const metadata = await image.metadata();
      if (
        metadata.format !== formats[file.mimetype] ||
        (metadata.pages ?? 1) > 1
      )
        throw new Error('Invalid image');
      jpeg = await image
        .rotate()
        .flatten({ background: '#ffffff' })
        .jpeg()
        .toBuffer();
    } catch {
      throw new BadRequestException('Invalid avatar image');
    }
    return this.usersRepository.manager.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('User not found');
      user.avatarPath = await this.storage.saveAvatar(id, jpeg);
      await manager.update(User, id, { avatarPath: user.avatarPath });
      return this.toProfile(user);
    });
  }

  async deleteAvatar(id: string) {
    return this.usersRepository.manager.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('User not found');
      if (user.avatarPath) await this.storage.delete(user.avatarPath);
      await manager.update(User, id, { avatarPath: null });
      user.avatarPath = null;
      return this.toProfile(user);
    });
  }

  async changePassword(
    id: string,
    data: ChangePasswordDto,
    currentSessionId: string,
  ) {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    if (
      !user.passwordHash ||
      !(await argon2.verify(user.passwordHash, data.currentPassword))
    ) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (data.currentPassword === data.newPassword) {
      throw new BadRequestException(
        'New password must differ from current password',
      );
    }
    const passwordHash = await argon2.hash(data.newPassword);
    // Compare-and-swap prevents concurrent requests from overwriting a newer password.
    const result = await this.usersRepository.update(
      { id, passwordHash: user.passwordHash, tokenVersion: user.tokenVersion },
      {
        passwordHash,
        tokenVersion: () => 'token_version + 1',
        passwordChangeSessionId: currentSessionId,
      },
    );
    if (!result.affected)
      throw new ConflictException(
        'Password changed concurrently; please try again',
      );
    return { message: 'Password changed successfully' };
  }
}
