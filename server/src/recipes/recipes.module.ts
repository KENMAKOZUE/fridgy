import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { OpenAiService } from './openai.service.js';
import { RecipesController } from './recipes.controller.js';
import { RecipesService } from './recipes.service.js';
import { ResponseCache } from './response-cache.js';

@Module({
  imports: [
    // Каждый запрос тратит деньги на OpenAI: не больше 10 в минуту с одного IP
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 10 }],
      errorMessage: 'Too many requests, please try again in a minute',
    }),
  ],
  controllers: [RecipesController],
  providers: [RecipesService, OpenAiService, ResponseCache],
})
export class RecipesModule {}
