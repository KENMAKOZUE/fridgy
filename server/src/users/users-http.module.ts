import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from './users.module.js';
import { UsersController } from './users.controller.js';

// Keep HTTP auth dependencies separate from the service used by AuthModule.
@Module({ imports: [AuthModule, UsersModule], controllers: [UsersController] })
export class UsersHttpModule {}
