import * as dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const configDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(configDir, '.env'),
  override: true,
});

export default {
  schema: resolve(configDir, 'prisma/schema.prisma'),
  migrations: {
    path: resolve(configDir, 'prisma/migrations'),
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
};