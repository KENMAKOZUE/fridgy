import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { configureApp } from './../src/app.setup.js';
import { OpenAiService } from './../src/recipes/openai.service.js';
import { MAX_IMAGE_BYTES } from './../src/recipes/recipes.controller.js';
import { RecipesModule } from './../src/recipes/recipes.module.js';
import type { ImageAnalysis } from './../src/recipes/recipes.schemas.js';

// Минимальный валидный PNG 1x1: FileTypeValidator проверяет сигнатуру файла
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const ANALYSIS: ImageAnalysis = {
  contains_food: true,
  ingredients: [{ name: 'egg', confidence: 0.9 }],
  recipes: [
    {
      title: 'Omelette',
      time_minutes: 10,
      difficulty: 'easy',
      used_ingredients: ['egg'],
      missing_ingredients: [],
      steps: ['Whisk the eggs.', 'Fry them.'],
    },
  ],
};

describe('RecipesController (e2e)', () => {
  let app: INestApplication<App>;
  const openAi = {
    analyzeImage: vi.fn<OpenAiService['analyzeImage']>(),
    suggestFromIngredients: vi.fn<OpenAiService['suggestFromIngredients']>(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    openAi.analyzeImage.mockResolvedValue(ANALYSIS);

    // Без AppModule: базе данных и настоящему OpenAI здесь делать нечего
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        RecipesModule,
      ],
    })
      .overrideProvider(OpenAiService)
      .useValue(openAi)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns ingredients and recipes for a valid image', async () => {
    const response = await request(app.getHttpServer())
      .post('/recipes/from-image')
      .field('language', 'ru')
      .attach('image', PNG_1X1, {
        filename: 'fridge.png',
        contentType: 'image/png',
      })
      .expect(200);

    expect(response.body).toEqual({
      ingredients: [{ name: 'egg', confidence: 0.9 }],
      recipes: [
        {
          id: expect.any(String),
          title: 'Omelette',
          time_minutes: 10,
          difficulty: 'easy',
          used_ingredients: ['egg'],
          missing_ingredients: [],
          steps: ['Whisk the eggs.', 'Fry them.'],
        },
      ],
    });
    expect(openAi.analyzeImage).toHaveBeenCalledWith({
      base64: PNG_1X1.toString('base64'),
      mimeType: 'image/png',
      language: 'ru',
    });
  });

  it('rejects a file that is not an image, even with an image mimetype', async () => {
    const response = await request(app.getHttpServer())
      .post('/recipes/from-image')
      .attach('image', Buffer.from('definitely not a picture'), {
        filename: 'fridge.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    expect(response.body).toMatchObject({ statusCode: 400 });
    expect(openAi.analyzeImage).not.toHaveBeenCalled();
  });

  it('rejects an unsupported image type', async () => {
    const gif = Buffer.from(
      'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
      'base64',
    );
    await request(app.getHttpServer())
      .post('/recipes/from-image')
      .attach('image', gif, {
        filename: 'fridge.gif',
        contentType: 'image/gif',
      })
      .expect(400);

    expect(openAi.analyzeImage).not.toHaveBeenCalled();
  });

  it('rejects a file larger than 10 MB', async () => {
    const oversized = Buffer.concat([
      PNG_1X1,
      Buffer.alloc(MAX_IMAGE_BYTES + 1 - PNG_1X1.length),
    ]);

    const response = await request(app.getHttpServer())
      .post('/recipes/from-image')
      .attach('image', oversized, {
        filename: 'huge.png',
        contentType: 'image/png',
      })
      .expect(413);

    expect(response.body).toMatchObject({ statusCode: 413 });
    expect(openAi.analyzeImage).not.toHaveBeenCalled();
  });

  it('requires the image field', async () => {
    await request(app.getHttpServer())
      .post('/recipes/from-image')
      .field('language', 'en')
      .expect(400);
  });

  it('rejects an unknown language', async () => {
    await request(app.getHttpServer())
      .post('/recipes/from-image')
      .field('language', 'de')
      .attach('image', PNG_1X1, { filename: 'a.png', contentType: 'image/png' })
      .expect(400);
  });
});
