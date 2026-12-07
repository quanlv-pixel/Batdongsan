import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { initEnvironment } from './config/env.config.js';

async function bootstrap() {
  initEnvironment();
  const app = await NestFactory.create(AppModule);

  // Global API prefix
  app.setGlobalPrefix('api');

  // Global validation pipe with strict whitelisting to strip unauthorized fields
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS — restrict origins in production via environment variable (supports comma-separated list)
  const rawOrigins = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  const origins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origins.length <= 1 ? (origins[0] ?? 'http://localhost:3000') : origins,
    credentials: true,
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`Backend listening on http://localhost:${port}`);
}
await bootstrap();