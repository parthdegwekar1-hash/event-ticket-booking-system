import type { DbClient } from '../db/pool.js';
import type { PublicUser, User, UserRole } from '../types/domain.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: number): Promise<PublicUser | null>;
  create(input: CreateUserInput): Promise<PublicUser>;
}

function mapUser(row: UserRow): User {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function createUserRepository(db: DbClient): UserRepository {
  return {
    async findByEmail(email: string): Promise<User | null> {
      const result = await db.query<UserRow>(
        `SELECT id, name, email, password_hash, role, created_at, updated_at
         FROM users
         WHERE email = $1`,
        [email],
      );
      const row = result.rows[0];
      return row ? mapUser(row) : null;
    },

    async findById(id: number): Promise<PublicUser | null> {
      const result = await db.query<UserRow>(
        `SELECT id, name, email, password_hash, role, created_at, updated_at
         FROM users
         WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row ? toPublicUser(mapUser(row)) : null;
    },

    async create(input: CreateUserInput): Promise<PublicUser> {
      const result = await db.query<UserRow>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, password_hash, role, created_at, updated_at`,
        [input.name, input.email, input.passwordHash, input.role ?? 'user'],
      );
      const row = result.rows[0];
      if (!row) {
        throw new Error('Failed to create user');
      }
      return toPublicUser(mapUser(row));
    },
  };
}
