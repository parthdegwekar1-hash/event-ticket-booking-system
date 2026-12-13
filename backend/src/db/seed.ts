import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../config/env.js';
import { createPool } from './pool.js';
import { hashPassword } from '../utils/auth.js';

export async function seedDatabase(connectionString: string): Promise<void> {
  const pool = createPool(connectionString);
  try {
    const adminHash = await hashPassword('Admin123!');
    const userHash = await hashPassword('User123!');

    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin'), ($4, $5, $6, 'user')
       ON CONFLICT (email) DO NOTHING`,
      ['System Admin', 'admin@example.com', adminHash, 'Demo User', 'user@example.com', userHash],
    );

    const events = [
      {
        code: 'EVT-TECH-2026',
        name: 'Incubyte Craftsmanship Summit',
        description: 'Hands-on TDD, clean architecture, and software craft workshops.',
        venue: 'Bengaluru Convention Center',
        category: 'conference',
        daysAhead: 14,
        price: 49.0,
        seats: 120,
      },
      {
        code: 'EVT-MUSIC-2026',
        name: 'Indie Synth Night',
        description: 'Live electronic and indie showcase featuring local artists.',
        venue: 'Echoes Amphitheatre',
        category: 'concert',
        daysAhead: 21,
        price: 29.5,
        seats: 80,
      },
      {
        code: 'EVT-THEATRE-2026',
        name: 'Midnight Stage: Modern Classics',
        description: 'Contemporary theatre double-bill at the central playhouse.',
        venue: 'Grand Lyric Theatre',
        category: 'theatre',
        daysAhead: 26,
        price: 42.0,
        seats: 65,
      },
      {
        code: 'EVT-SPORTS-2026',
        name: 'City Championship Finals',
        description: 'Premier evening stadium matchup under floodlights.',
        venue: 'Metro Olympic Stadium',
        category: 'sports',
        daysAhead: 30,
        price: 65.0,
        seats: 200,
      },
    ];

    for (const evt of events) {
      const eventDate = new Date(Date.now() + evt.daysAhead * 86_400_000);
      await pool.query(
        `INSERT INTO events (
           event_code, name, description, venue, category, event_date,
           ticket_price, total_seats, available_seats, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, 'active')
         ON CONFLICT (event_code) DO UPDATE
           SET category = EXCLUDED.category`,
        [
          evt.code,
          evt.name,
          evt.description,
          evt.venue,
          evt.category,
          eventDate,
          evt.price,
          evt.seats,
        ],
      );
    }
  } finally {
    await pool.end();
  }
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const config = loadConfig();
  seedDatabase(config.databaseUrl)
    .then(() => {
      console.log('Database seed completed successfully.');
    })
    .catch((err) => {
      console.error('Database seed failed:', err);
      process.exitCode = 1;
    });
}
