import type { INestApplication } from '@nestjs/common';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';

// Общая настройка приложения для main.ts и e2e-тестов
export function configureApp(app: INestApplication): void {
  app.enableCors();
  app.useGlobalFilters(new AllExceptionsFilter());
}
