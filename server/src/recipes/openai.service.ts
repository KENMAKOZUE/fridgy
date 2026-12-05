import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import type { ResponseInputContent } from 'openai/resources/responses/responses';
import type { ReasoningEffort } from 'openai/resources/shared';
import type { z } from 'zod';
import {
  IMAGE_INSTRUCTIONS,
  INGREDIENTS_INSTRUCTIONS,
  ingredientsUserText,
  languageRule,
} from './recipes.prompts.js';
import {
  ImageAnalysisSchema,
  RecipeIdeasSchema,
  type ImageAnalysis,
  type RecipeIdeas,
} from './recipes.schemas.js';
import type { Language } from './recipes.types.js';

export interface AnalyzeImageInput {
  base64: string; // без префикса data:
  mimeType: string;
  language: Language;
}

export interface SuggestFromIngredientsInput {
  ingredients: string[];
  language: Language;
}

// gpt-5*, gpt-6* и o-серия (o3, o4-mini...) принимают параметр reasoning
function isReasoningModel(model: string): boolean {
  return /^(gpt-[5-9]|o\d)/.test(model);
}

const AI_FAILED = 'Could not get recipes from AI, please try again';

// Обёртка над OpenAI SDK. Наружу выходят только HttpException с общими сообщениями:
// ни текст ошибки OpenAI, ни ключ в ответ клиенту не попадают.
@Injectable()
export class OpenAiService {
  private readonly logger = new Logger(OpenAiService.name);
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly reasoningEffort?: ReasoningEffort;

  constructor(config: ConfigService) {
    this.client = new OpenAI({
      apiKey: config.getOrThrow<string>('OPENAI_API_KEY'),
      timeout: config.get<number>('OPENAI_TIMEOUT_MS', 50_000),
      // Повтор делает клиент: иначе два запроса подряд не уложатся в его таймаут
      maxRetries: 0,
    });
    this.model = config.get<string>('OPENAI_MODEL', 'gpt-6.1-terra');
    // Без явного значения reasoning-модели думают на medium, а это самый долгий вариант.
    // low есть у всех поколений, поэтому он безопасное умолчание
    this.reasoningEffort =
      config.get<ReasoningEffort>('OPENAI_REASONING_EFFORT') ??
      (isReasoningModel(this.model) ? 'low' : undefined);
  }

  analyzeImage(input: AnalyzeImageInput): Promise<ImageAnalysis> {
    return this.parse(
      ImageAnalysisSchema,
      'image_analysis',
      IMAGE_INSTRUCTIONS,
      [
        {
          type: 'input_image',
          image_url: `data:${input.mimeType};base64,${input.base64}`,
          // high: мелкие этикетки читаются надёжнее; фото уже уменьшено клиентом до 1024 px
          detail: 'high',
        },
        { type: 'input_text', text: languageRule(input.language) },
      ],
    );
  }

  suggestFromIngredients(
    input: SuggestFromIngredientsInput,
  ): Promise<RecipeIdeas> {
    return this.parse(
      RecipeIdeasSchema,
      'recipe_ideas',
      INGREDIENTS_INSTRUCTIONS,
      [
        {
          type: 'input_text',
          text: ingredientsUserText(input.ingredients, input.language),
        },
      ],
    );
  }

  private async parse<T extends z.ZodType>(
    schema: T,
    name: string,
    instructions: string,
    content: ResponseInputContent[],
  ): Promise<z.infer<T>> {
    let response;
    try {
      response = await this.client.responses.parse({
        model: this.model,
        instructions,
        input: [{ role: 'user', content }],
        text: { format: zodTextFormat(schema, name) },
        max_output_tokens: 16_000,
        ...(this.reasoningEffort && {
          reasoning: { effort: this.reasoningEffort },
        }),
      });
    } catch (error) {
      throw this.mapError(error);
    }

    // null при отказе модели или обрезанном ответе
    if (!response.output_parsed) {
      this.logger.warn(`OpenAI returned no parsed output (${response.status})`);
      throw new BadGatewayException(AI_FAILED);
    }
    return response.output_parsed as z.infer<T>;
  }

  private mapError(error: unknown): HttpException {
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      this.logger.warn('OpenAI request timed out');
      return new GatewayTimeoutException('AI took too long to respond');
    }
    if (error instanceof OpenAI.RateLimitError) {
      this.logger.warn('OpenAI rate limit or quota exceeded');
      return new HttpException(
        'AI is busy, please try again in a minute',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (error instanceof OpenAI.AuthenticationError) {
      this.logger.error('OpenAI rejected OPENAI_API_KEY');
      return new BadGatewayException(AI_FAILED);
    }
    if (error instanceof OpenAI.APIError) {
      // Только статус и код: текст ошибки может содержать части запроса
      this.logger.error(
        `OpenAI API error ${error.status ?? 'network'} ${error.code ?? ''}`,
      );
      return new BadGatewayException(AI_FAILED);
    }
    // Например, ответ не прошёл проверку схемы
    this.logger.error(
      `OpenAI response handling failed: ${error instanceof Error ? error.name : 'unknown'}`,
    );
    return new BadGatewayException(AI_FAILED);
  }
}
