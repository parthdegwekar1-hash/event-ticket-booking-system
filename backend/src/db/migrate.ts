import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../config/env.js';
import { createPool } from './pool.js';

export async function runMigrations(connectionString: string): Promise<void> {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const schemaPath = path.resolve(currentDir, '../../database/schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf-8');

  const pool = createPool(connectionString);
  try {
    await pool.query(sql);
  } finally {
    await pool.end();
  }
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const config = loadConfig();
  runMigrations(config.databaseUrl)
    .then(() => {
      console.log('Database schema migration completed successfully.');
    })
    .catch((err) => {
      console.error('Database migration failed:', err);
      process.exitCode = 1;
    });
}
