import { z } from 'zod';

// Пустая строка в .env (KEY=) считается незаданной, чтобы срабатывали default и required
const blankToUndefined = (value: unknown) => (value === '' ? undefined : value);

const EnvSchema = z
  .object({
    PORT: z.preprocess(
      blankToUndefined,
      z.coerce.number().int().positive().default(3000),
    ),
    OPENAI_API_KEY: z.preprocess(
      blankToUndefined,
      z.string({ error: 'OPENAI_API_KEY is required for the recipes feature' }),
    ),
    // Модель должна понимать изображения и поддерживать structured outputs
    OPENAI_MODEL: z.preprocess(
      blankToUndefined,
      z.string().default('gpt-6.1-terra'),
    ),
    // Только для reasoning-моделей (gpt-5*, gpt-6*, o*). none/minimal/low заметно ускоряют ответ.
    // У gpt-6* нет minimal (есть none), у старых gpt-5/gpt-5-mini нет none — модель отклонит неподходящее значение
    OPENAI_REASONING_EFFORT: z.preprocess(
      blankToUndefined,
      z
        .enum(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'])
        .optional(),
    ),
    // Меньше 60 с таймаута мобильного клиента, чтобы клиент успел получить 504
    OPENAI_TIMEOUT_MS: z.preprocess(
      blankToUndefined,
      z.coerce.number().int().positive().default(50_000),
    ),
  })
  // Остальные переменные (DB_*, JWT_SECRET, ...) проверяют их модули
  .loose();

export type Env = z.infer<typeof EnvSchema>;

// Вызывается ConfigModule при старте: приложение не запустится с неверным окружением.
// В сообщение попадают только имена переменных, не их значения.
export function validateEnv(config: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
