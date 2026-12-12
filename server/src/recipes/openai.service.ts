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
import type {
  ResponseCreateParamsNonStreaming,
  ResponseInputContent,
  ResponseUsage,
} from 'openai/resources/responses/responses';
import type { ReasoningEffort } from 'openai/resources/shared';
import type { z } from 'zod';
import {
  FOOD_REFERENCE,
  IMAGE_INSTRUCTIONS,
  INGREDIENTS_INSTRUCTIONS,
  PHOTO_INGREDIENTS_INSTRUCTIONS,
  ingredientsUserText,
  languageRule,
} from './recipes.prompts.js';
import {
  ImageAnalysisSchema,
  PhotoIngredientsSchema,
  RecipeIdeasSchema,
  type ImageAnalysis,
  type PhotoIngredients,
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

export interface AiCallRecord {
  endpoint: string;
  model: string;
  effort?: string;
  status: string;
  duration_ms: number;
  input_tokens: number;
  cached_tokens: number;
  cache_write_tokens: number;
  output_tokens: number;
  reasoning_tokens: number;
}

// gpt-5*, gpt-6* и o-серия (o3, o4-mini...) принимают параметр reasoning
function isReasoningModel(model: string): boolean {
  return /^(gpt-[5-9]|o\d)/.test(model);
}

function supportsCacheBreakpoints(model: string): boolean {
  return /^gpt-(5\.([6-9]|\d\d)|[6-9])/.test(model);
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
  private readonly imageDetail: 'low' | 'high' | 'auto';
  private readonly maxOutputTokens: number;
  private readonly promptCache: boolean;
  onCall?: (record: AiCallRecord) => void;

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
    this.imageDetail =
      config.get<'low' | 'high' | 'auto'>('OPENAI_IMAGE_DETAIL') || 'high';
    this.maxOutputTokens =
      Number(config.get('OPENAI_MAX_OUTPUT_TOKENS')) || 6000;
    this.promptCache =
      supportsCacheBreakpoints(this.model) &&
      config.get('OPENAI_PROMPT_CACHE') !== 'off';
  }

  analyzeImage(input: AnalyzeImageInput): Promise<ImageAnalysis> {
    return this.parse(
      'from-image',
      ImageAnalysisSchema,
      'image_analysis',
      IMAGE_INSTRUCTIONS,
      this.imageContent(input),
      input.language,
    );
  }

  extractIngredients(input: AnalyzeImageInput): Promise<PhotoIngredients> {
    return this.parse(
      'ingredients',
      PhotoIngredientsSchema,
      'photo_ingredients',
      PHOTO_INGREDIENTS_INSTRUCTIONS,
      this.imageContent(input),
      input.language,
    );
  }

  suggestFromIngredients(
    input: SuggestFromIngredientsInput,
  ): Promise<RecipeIdeas> {
    return this.parse(
      'from-ingredients',
      RecipeIdeasSchema,
      'recipe_ideas',
      INGREDIENTS_INSTRUCTIONS,
      [
        {
          type: 'input_text',
          text: ingredientsUserText(input.ingredients, input.language),
        },
      ],
      input.language,
    );
  }

  private imageContent(input: AnalyzeImageInput): ResponseInputContent[] {
    return [
      { type: 'input_text', text: languageRule(input.language) },
      {
        type: 'input_image',
        image_url: `data:${input.mimeType};base64,${input.base64}`,
        detail: this.imageDetail,
      },
    ];
  }

  private async parse<T extends z.ZodType>(
    endpoint: string,
    schema: T,
    name: string,
    instructions: string,
    content: ResponseInputContent[],
    language: Language,
  ): Promise<z.infer<T>> {
    const startedAt = Date.now();
    let response;
    try {
      response = await this.client.responses.parse({
        model: this.model,
        ...this.prompt(instructions, content),
        text: { format: zodTextFormat(schema, name) },
        max_output_tokens: this.maxOutputTokens,
        prompt_cache_key: `fridgy:${endpoint}:${language}`,
        ...(this.reasoningEffort && {
          reasoning: { effort: this.reasoningEffort },
        }),
      });
    } catch (error) {
      this.record(endpoint, 'error', startedAt);
      throw this.mapError(error);
    }
    this.record(
      endpoint,
      response.status ?? 'unknown',
      startedAt,
      response.usage,
    );

    // null при отказе модели или обрезанном ответе
    if (!response.output_parsed) {
      this.logger.warn(`OpenAI returned no parsed output (${response.status})`);
      throw new BadGatewayException(AI_FAILED);
    }
    return response.output_parsed as z.infer<T>;
  }

  private prompt(
    instructions: string,
    content: ResponseInputContent[],
  ): Pick<
    ResponseCreateParamsNonStreaming,
    'instructions' | 'input' | 'prompt_cache_options'
  > {
    if (!this.promptCache) {
      return { instructions, input: [{ role: 'user', content }] };
    }
    return {
      prompt_cache_options: { mode: 'explicit' },
      input: [
        {
          role: 'developer',
          content: [
            {
              type: 'input_text',
              text: `${instructions}\n\n${FOOD_REFERENCE}`,
              prompt_cache_breakpoint: { mode: 'explicit' },
            },
          ],
        },
        { role: 'user', content },
      ],
    };
  }

  private record(
    endpoint: string,
    status: string,
    startedAt: number,
    usage?: ResponseUsage,
  ): void {
    const record: AiCallRecord = {
      endpoint,
      model: this.model,
      effort: this.reasoningEffort ?? undefined,
      status,
      duration_ms: Date.now() - startedAt,
      input_tokens: usage?.input_tokens ?? 0,
      cached_tokens: usage?.input_tokens_details?.cached_tokens ?? 0,
      cache_write_tokens: usage?.input_tokens_details?.cache_write_tokens ?? 0,
      output_tokens: usage?.output_tokens ?? 0,
      reasoning_tokens: usage?.output_tokens_details?.reasoning_tokens ?? 0,
    };
    this.logger.log(`AI call ${JSON.stringify(record)}`);
    this.onCall?.(record);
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
