# Nexora Candidate Service

NestJS 12 + Prisma 7 microservice for candidate profile and career management.

## Setup

```bash
cp .env.example .env
pnpm --filter candidate-service exec prisma generate --config prisma7.config.ts
pnpm --filter candidate-service dev
```

## Health Check

- `GET /api/v1/health`
