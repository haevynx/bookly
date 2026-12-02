import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import type { AppEnv } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const logger = app.get(Logger);
  app.useLogger(logger);

  const configService = app.get<ConfigService<AppEnv, true>>(ConfigService);
  const port = configService.get('PORT', { infer: true });
  const corsOrigins = configService
    .get('CORS_ORIGINS', { infer: true })
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const swaggerEnabled = configService.get('SWAGGER_ENABLED', { infer: true });

  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });
  app.enableShutdownHooks();

  configureApp(app);

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Bookly API')
      .setDescription(
        'Bookly REST API — Barber Shop & Hair Salon SaaS & Booking Platform',
      )
      .setVersion(configService.get('APP_VERSION', { infer: true }))
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(port);
  logger.log(`Bookly API listening on http://localhost:${port}/api/v1`);
  if (swaggerEnabled) {
    logger.log(`Swagger UI available at http://localhost:${port}/api/docs`);
  }
}

void bootstrap();
