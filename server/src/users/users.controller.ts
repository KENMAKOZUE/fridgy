import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { UsersService } from './users.service.js';
import { updateUserSchema } from './dto/update-user.dto.js';
import { changePasswordSchema } from './dto/change-password.dto.js';

type AuthenticatedRequest = Request & { user: { id: string; jti: string } };

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.usersService.profile(request.user.id);
  }

  @Patch('me')
  async update(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    const result = updateUserSchema.safeParse(body);
    if (!result.success)
      throw new BadRequestException({
        message: 'Validation failed',
        errors: result.error.issues,
      });
    return this.usersService.toProfile(
      await this.usersService.update(request.user.id, result.data),
    );
  }

  @Post('me/password')
  @HttpCode(200)
  changePassword(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    const result = changePasswordSchema.safeParse(body);
    if (!result.success)
      throw new BadRequestException({
        message: 'Validation failed',
        errors: result.error.issues,
      });
    return this.usersService.changePassword(
      request.user.id,
      result.data,
      request.user.jti,
    );
  }

  @Put('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  setAvatar(
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.usersService.setAvatar(request.user.id, file);
  }

  @Delete('me/avatar')
  deleteAvatar(@Req() request: AuthenticatedRequest) {
    return this.usersService.deleteAvatar(request.user.id);
  }
}
