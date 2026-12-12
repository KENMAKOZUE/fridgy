import { z } from 'zod';
import { displayNameSchema } from '../../auth/dto/register.dto.js';

export const updateUserSchema = z
  .object({
    displayName: displayNameSchema.nullable().optional(),
  })
  .strict();

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
