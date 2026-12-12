import { z } from 'zod';
import { passwordSchema } from '../../auth/dto/register.dto.js';

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordSchema,
  })
  .strict();

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
