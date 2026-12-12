import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import * as argon2 from 'argon2';
import sharp from 'sharp';
import { UsersHttpModule } from '../dist/users/users-http.module.js';
import { User } from '../dist/database/entities/user.entity.js';
import { RevokedToken } from '../dist/database/entities/revoked-token.entity.js';
import { PasswordResetToken } from '../dist/database/entities/password-reset-token.entity.js';
import { StorageService } from '../dist/storage/storage.service.js';
import { StorageModule } from '../dist/storage/storage.module.js';
import { MailService } from '../dist/mail/mail.service.js';

// Real Nest modules, JWT guard and HTTP serialization; repository/storage are in-memory doubles.
await test('profile, password sessions and avatar HTTP contract', async () => {
  const user = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'amir@example.com',
    displayName: 'Amir',
    createdAt: new Date('2026-12-12T00:00:00Z'),
    passwordHash: await argon2.hash('old-password'),
    tokenVersion: 0,
    avatarPath: null,
  };
  const update = async (criteria, data) => {
    if (
      typeof criteria === 'object' &&
      Object.entries(criteria).some(([k, v]) => user[k] !== v)
    )
      return { affected: 0 };
    for (const [key, value] of Object.entries(data))
      user[key] = typeof value === 'function' ? user[key] + 1 : value;
    return { affected: 1 };
  };
  const repo = {
    findOne: async () => ({ ...user }),
    update,
    manager: {
      transaction: async (fn) =>
        fn({
          findOne: async () => ({ ...user }),
          update: async (_entity, id, data) => update(id, data),
        }),
    },
  };
  const files = new Map();
  const storage = {
    publicUrl: (key) => `/uploads/${key}`,
    saveAvatar: async (id, bytes) => {
      const key = `avatars/${id}.jpg`;
      files.set(key, bytes);
      return key;
    },
    delete: async (key) => {
      files.delete(key);
    },
  };
  const builder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ JWT_SECRET: 'profile-test-only-secret' })],
      }),
      StorageModule,
      UsersHttpModule,
    ],
  });
  builder.overrideProvider(getRepositoryToken(User)).useValue(repo);
  builder
    .overrideProvider(getRepositoryToken(RevokedToken))
    .useValue({ exists: async () => false });
  builder.overrideProvider(getRepositoryToken(PasswordResetToken)).useValue({});
  builder.overrideProvider(StorageService).useValue(storage);
  builder.overrideProvider(MailService).useValue({});
  const module = await builder.compile();
  const app = module.createNestApplication();
  await app.init();
  try {
    const api = request(app.getHttpServer());
    await api.get('/users/me').expect(401);
    await api.get('/auth/me').expect(401);
    const login = () =>
      api
        .post('/auth/login')
        .send({ email: user.email, password: 'old-password' })
        .expect(201);
    const first = (await login()).body.accessToken;
    const other = (await login()).body.accessToken;
    const auth = (token) => ({ Authorization: `Bearer ${token}` });
    const profile = (await api.get('/users/me').set(auth(first)).expect(200))
      .body;
    assert.deepEqual(
      Object.keys(profile).sort(),
      ['id', 'email', 'displayName', 'avatarUrl', 'createdAt'].sort(),
    );
    assert.deepEqual(
      (await api.get('/auth/me').set(auth(first)).expect(200)).body,
      profile,
    );
    assert.equal(
      (
        await api
          .patch('/users/me')
          .set(auth(first))
          .send({ displayName: '  New name  ' })
          .expect(200)
      ).body.displayName,
      'New name',
    );
    for (const data of [
      { displayName: ' ' },
      { displayName: 'a' },
      { displayName: 'a'.repeat(101) },
      { email: 'hacked@example.com' },
    ])
      await api.patch('/users/me').set(auth(first)).send(data).expect(400);
    assert.equal(
      (
        await api
          .patch('/users/me')
          .set(auth(first))
          .send({ displayName: null })
          .expect(200)
      ).body.displayName,
      null,
    );
    const wrong = await api
      .post('/users/me/password')
      .set(auth(first))
      .send({ currentPassword: 'wrong', newPassword: 'new-password' })
      .expect(400);
    assert.equal(wrong.body.message, 'Current password is incorrect');
    await api.get('/users/me').set(auth(first)).expect(200);
    await api
      .post('/users/me/password')
      .set(auth(first))
      .send({ currentPassword: 'old-password', newPassword: 'old-password' })
      .expect(400);
    await api
      .post('/users/me/password')
      .set(auth(first))
      .send({ currentPassword: 'old-password', newPassword: 'new-password' })
      .expect(200);
    await api.get('/users/me').set(auth(first)).expect(200);
    await api.get('/users/me').set(auth(other)).expect(401);
    await api
      .post('/auth/login')
      .send({ email: user.email, password: 'old-password' })
      .expect(401);
    const fresh = (
      await api
        .post('/auth/login')
        .send({ email: user.email, password: 'new-password' })
        .expect(201)
    ).body.accessToken;
    await api.get('/users/me').set(auth(fresh)).expect(200);
    const png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const avatar = await api
      .put('/users/me/avatar')
      .set(auth(first))
      .attach('file', png, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(200);
    assert.equal(avatar.body.avatarUrl, `/uploads/avatars/${user.id}.jpg`);
    assert.equal(
      (await sharp(files.get(`avatars/${user.id}.jpg`)).metadata()).format,
      'jpeg',
    );
    assert.deepEqual(
      (await api.get('/auth/me').set(auth(first)).expect(200)).body,
      avatar.body,
    );
    await api
      .put('/users/me/avatar')
      .set(auth(first))
      .attach('file', png, { filename: 'avatar.gif', contentType: 'image/gif' })
      .expect(400);
    await api
      .put('/users/me/avatar')
      .set(auth(first))
      .attach('file', Buffer.alloc(2 * 1024 * 1024 + 1), {
        filename: 'large.jpg',
        contentType: 'image/jpeg',
      })
      .expect(413);
    assert.equal(
      (await api.delete('/users/me/avatar').set(auth(first)).expect(200)).body
        .avatarUrl,
      null,
    );
    assert.equal(files.size, 0);
    await api.delete('/users/me/avatar').set(auth(first)).expect(200);
  } finally {
    await app.close();
  }
});
