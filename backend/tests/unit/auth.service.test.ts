import { describe, expect, it, vi } from 'vitest';
import { createAuthService } from '../../src/services/auth.service.js';
import type { UserRepository } from '../../src/repositories/user.repository.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../src/utils/errors.js';
import { hashPassword } from '../../src/utils/auth.js';

function makeUserRepo(overrides: Partial<UserRepository> = {}): UserRepository {
  return {
    findByEmail: vi.fn().mockResolvedValue(null),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    ...overrides,
  };
}

describe('AuthService', () => {
  const jwtSecret = 'test-secret-for-auth-service-unit-tests';

  it('registers a new user with hashed password and returns JWT', async () => {
    const repo = makeUserRepo({
      create: vi.fn().mockResolvedValue({
        id: 1,
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
        createdAt: new Date(),
      }),
    });

    const service = createAuthService(repo, jwtSecret, '1h');
    const result = await service.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(result.user.email).toBe('alice@example.com');
    expect(result.user.role).toBe('user');
    expect(result.token).toBeTypeOf('string');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
      }),
    );
  });

  it('rejects duplicate email registration with ConflictError', async () => {
    const repo = makeUserRepo({
      findByEmail: vi.fn().mockResolvedValue({
        id: 1,
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hash',
        role: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    });

    const service = createAuthService(repo, jwtSecret, '1h');
    await expect(
      service.register({ name: 'Alice', email: 'alice@example.com', password: 'Password123!' }),
    ).rejects.toThrow(ConflictError);
  });

  it('authenticates valid credentials and rejects wrong password', async () => {
    const passwordHash = await hashPassword('CorrectPass123');
    const repo = makeUserRepo({
      findByEmail: vi.fn().mockResolvedValue({
        id: 2,
        name: 'Bob',
        email: 'bob@example.com',
        passwordHash,
        role: 'admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    });

    const service = createAuthService(repo, jwtSecret, '1h');
    const success = await service.login({ email: 'bob@example.com', password: 'CorrectPass123' });
    expect(success.user.role).toBe('admin');
    expect(success.token).toBeTruthy();

    await expect(
      service.login({ email: 'bob@example.com', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('throws NotFoundError when profile user does not exist', async () => {
    const repo = makeUserRepo();
    const service = createAuthService(repo, jwtSecret, '1h');

    await expect(service.getProfile(999)).rejects.toThrow(NotFoundError);
  });
});
