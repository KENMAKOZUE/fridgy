import {
  BadRequestException,
  Body,
  Controller,
  FileTypeValidator,
  HttpCode,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { z } from 'zod';
import { RecipesService } from './recipes.service.js';
import { fromImageSchema, fromIngredientsSchema } from './recipes.schemas.js';
import type { IngredientsResponse, RecipesResponse } from './recipes.types.js';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function validate<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException({
      message: 'Validation failed',
      errors: result.error.issues,
    });
  }
  return result.data;
}

// Без dest multer хранит файл в памяти (file.buffer).
// Лимит multer обрывает загрузку больших файлов сразу (413), не дочитывая их в память
const imageUpload = () =>
  FileInterceptor('image', {
    limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  });

const imagePipe = () =>
  new ParseFilePipe({
    validators: [
      new MaxFileSizeValidator({
        maxSize: MAX_IMAGE_BYTES,
        message: 'Image must be at most 10 MB',
      }),
      // Тип проверяется по содержимому файла (magic numbers), а не по заголовку клиента
      new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ }),
    ],
  });

@Controller('recipes')
@UseGuards(ThrottlerGuard)
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Post('from-image')
  @HttpCode(200)
  @UseInterceptors(imageUpload())
  fromImage(
    @UploadedFile(imagePipe()) image: Express.Multer.File,
    @Body() body: unknown,
  ): Promise<RecipesResponse> {
    const { language } = validate(fromImageSchema, body ?? {});
    return this.recipesService.fromImage(
      { buffer: image.buffer, mimeType: image.mimetype },
      language,
    );
  }

  @Post('ingredients')
  @HttpCode(200)
  @UseInterceptors(imageUpload())
  ingredients(
    @UploadedFile(imagePipe()) image: Express.Multer.File,
    @Body() body: unknown,
  ): Promise<IngredientsResponse> {
    const { language } = validate(fromImageSchema, body ?? {});
    return this.recipesService.ingredientsFromImage(
      { buffer: image.buffer, mimeType: image.mimetype },
      language,
    );
  }

  @Post('from-ingredients')
  @HttpCode(200)
  fromIngredients(@Body() body: unknown): Promise<RecipesResponse> {
    const { ingredients, language, refresh } = validate(
      fromIngredientsSchema,
      body,
    );
    return this.recipesService.fromIngredients(ingredients, language, refresh);
  }
}
