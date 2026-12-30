import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CatalogController } from './catalog.controller.js';
import { PrismaService } from './prisma.service.js';

@Module({ controllers: [CatalogController], providers: [PrismaService] })
class AppModule {}

async function main() {
  const app = await NestFactory.create(AppModule);
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.use((_req: unknown, res: import('node:http').ServerResponse, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    next();
  });
  app.setGlobalPrefix('api/v1');
  // The production web service fetches the catalog over the private network.
  const allowedOrigins = process.env.CORS_ORIGINS?.split(',').map(s => s.trim()).filter(Boolean);
  if (allowedOrigins?.length || process.env.NODE_ENV !== 'production') {
    app.enableCors({ origin: allowedOrigins?.length ? allowedOrigins : true, methods: ['GET', 'HEAD'] });
  }
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
