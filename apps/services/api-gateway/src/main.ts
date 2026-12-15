import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import {
  createAccountStatusMiddleware,
  createServiceProxy,
} from './proxy/proxy.middleware.js';
import { getProxyRoutes } from './proxy/proxy.routes.js';

async function bootstrap() {
  const logger = new Logger('ApiGateway');

  // Disable built-in bodyParser so raw streams (JSON, multipart/form-data) proxy untouched
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
  });

  const configService = app.get(ConfigService);

  const envOrigins = (
    configService.get<string>('FRONTEND_URL') || 'http://localhost:5173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([
      ...envOrigins,
      'http://localhost:5173',
      'http://localhost:5175',
    ]),
  );

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-organization-id'],
  });

  const timeoutMs = Number(configService.get<string>('PROXY_TIMEOUT_MS')) || 30000;
  const routes = getProxyRoutes(configService);
  const identityServiceUrl =
    configService.get<string>('IDENTITY_SERVICE_URL') || 'http://localhost:3001';
  const accountStatusMiddleware = createAccountStatusMiddleware(identityServiceUrl);

  for (const route of routes) {
    if (route.prefix !== '/api/v1/auth') {
      app.use(route.prefix, accountStatusMiddleware, createServiceProxy(route, timeoutMs));
    } else {
      app.use(route.prefix, createServiceProxy(route, timeoutMs));
    }
    logger.log(`Mapped ${route.prefix}/* -> ${route.targetUrl} (${route.serviceName})`);
  }

  const port = Number(configService.get<string>('PORT')) || 3000;
  await app.listen(port);
  logger.log(`API Gateway listening on port ${port}`);
}

void bootstrap();
