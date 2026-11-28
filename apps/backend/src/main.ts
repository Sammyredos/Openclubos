import * as fs from 'fs';
import * as path from 'path';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import * as dotenv from 'dotenv';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { RedisIoAdapter } from './common/redis-io.adapter';

// Load .env from root
dotenv.config({ path: path.join(__dirname, '../../../.env') });

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });

  // Trust proxy (required for rate limiting behind Nginx/ALB)
  app.set('trust proxy', 1);

  // Global prefix
  app.setGlobalPrefix('api');

  // Security — use strict CSP in production
  if (process.env.NODE_ENV === 'production') {
    app.use(helmet());
  } else {
    app.use(helmet({ contentSecurityPolicy: false }));
  }

  // Scope 10MB JSON payload limit strictly to upload/media routes; keep 2MB default elsewhere to reduce DoS surface
  app.use('/api/uploads', json({ limit: '10mb' }));
  app.use('/api/uploads', urlencoded({ extended: true, limit: '10mb' }));
  app.use('/api/tournaments', json({ limit: '10mb' }));
  app.use('/api/clubs', json({ limit: '10mb' }));
  app.use('/api/members', json({ limit: '10mb' }));
  app.use(json({ limit: '2mb' }));
  app.use(urlencoded({ extended: true, limit: '2mb' }));

  const configuredOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
    throw new Error(
      'FRONTEND_URL environment variable is required in production.',
    );
  }

  // CORS — strict allowlist (supports comma-separated FRONTEND_URL origins) in production, permissive local origins in development
  const allowedOrigins =
    process.env.NODE_ENV === 'production' ? configuredOrigins : true;

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-XSRF-TOKEN',
      'x-idempotency-key',
      'idempotency-key',
      'x-client-platform',
      'x-requested-with',
      'Accept',
    ],
    credentials: true,
  });

  app.use(compression());
  app.use(cookieParser());

  // Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Global Exception Filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // WebSockets Redis Adapter
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis(
    process.env.CACHE_REDIS_URL ||
      process.env.REDIS_URL ||
      'redis://localhost:6379',
  );
  app.useWebSocketAdapter(redisIoAdapter);

  // Swagger API Documentation (accessible in non-production, or when ENABLE_SWAGGER=true)
  if (
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_SWAGGER === 'true'
  ) {
    const config = new DocumentBuilder()
      .setTitle('OpenclubOS REST API')
      .setDescription(
        'OpenclubOS tournament management, real-time leaderboard, purse payouts, and golfer networking backend API.',
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter your JWT access token',
          in: 'header',
        },
        'JWT-auth',
      )
      .addTag(
        'Auth',
        'Authentication, registration, OTP email verification, and token rotation',
      )
      .addTag(
        'Tournaments',
        'Tournament creation, registration, scoring flights, and event details',
      )
      .addTag(
        'Scores & Leaderboard',
        'Hole-by-hole scoring, cryptographic attestation, and live standings',
      )
      .addTag(
        'Withdrawals & Wallets',
        'Organizer purse escrow, payout requests, bank accounts, and disbursements',
      )
      .addTag(
        'Clubs & Courses',
        'Golf club profiles, course geometries, holes, yardages, and pars',
      )
      .addTag(
        'Members & Golfers',
        'User directory, handicap indexes, classification, and club affiliations',
      )
      .addTag(
        'Reports',
        'Moderation reports, dispute handling, and player attestation audits',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        docExpansion: 'none',
        filter: true,
        tagsSorter: 'alpha',
      },
    });
  }

  // gRPC setup
  const protoCandidates = [
    path.join(__dirname, '../../../packages/proto/leaderboard.proto'),
    path.join(__dirname, '../packages/proto/leaderboard.proto'),
    path.join(__dirname, './packages/proto/leaderboard.proto'),
    path.join(process.cwd(), 'packages/proto/leaderboard.proto'),
    path.join(process.cwd(), 'proto/leaderboard.proto'),
  ];
  const resolvedProtoPath =
    protoCandidates.find((p) => fs.existsSync(p)) ?? protoCandidates[0];

  const grpcUrl = process.env.GRPC_URL || '127.0.0.1:50051';
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'leaderboard',
      protoPath: resolvedProtoPath,
      url: grpcUrl,
    },
  });

  await app.startAllMicroservices();

  const preferredPort = Number(process.env.BACKEND_PORT ?? 3001);
  const port = await listenWithFallback(app, preferredPort);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`gRPC Microservice is listening securely on ${grpcUrl}`);

  if (process.env.NODE_ENV !== 'production') {
    console.log(`Swagger documentation: http://localhost:${port}/api/docs`);
  }
}
bootstrap();
// Trigger restart for Prisma client

async function listenWithFallback(
  app: INestApplication,
  preferredPort: number,
) {
  const maxAttempts = 20;
  const startPort = Number.isFinite(preferredPort) ? preferredPort : 3001;

  for (let port = startPort; port < startPort + maxAttempts; port++) {
    try {
      await app.listen(port);
      return port;
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err?.code !== 'EADDRINUSE') throw error;
    }
  }

  throw new Error(
    `No available port found in range ${startPort}-${startPort + maxAttempts - 1}`,
  );
}
