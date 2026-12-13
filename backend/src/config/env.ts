import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(currentDir, '../../../.env');

dotenv.config({ path: rootEnvPath });
dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
}

function resolveDatabaseUrl(): string {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0) {
    return process.env.DATABASE_URL.trim();
  }

  const user = process.env.POSTGRES_USER ?? 'postgres';
  const password = process.env.POSTGRES_PASSWORD ?? '';
  const host = process.env.POSTGRES_HOST ?? 'localhost';
  const port = process.env.POSTGRES_PORT ?? '5432';
  const db = process.env.POSTGRES_DB ?? 'event_booking';

  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${db}`;
}

export function loadConfig(): AppConfig {
  const portRaw = Number(process.env.PORT ?? 5000);
  const port = Number.isInteger(portRaw) && portRaw > 0 ? portRaw : 5000;
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const jwtSecret =
    process.env.JWT_SECRET && process.env.JWT_SECRET !== 'replace_with_a_long_random_secret'
      ? process.env.JWT_SECRET
      : 'dev-only-insecure-fallback-secret-change-me';

  if (nodeEnv === 'production' && jwtSecret === 'dev-only-insecure-fallback-secret-change-me') {
    throw new Error('JWT_SECRET must be set to a strong secret in production');
  }

  return {
    port,
    nodeEnv,
    databaseUrl: resolveDatabaseUrl(),
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  };
}
