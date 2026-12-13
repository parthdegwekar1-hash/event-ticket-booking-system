import type jwt from 'jsonwebtoken';
import type { UserRepository } from '../repositories/user.repository.js';
import type { PublicUser } from '../types/domain.js';
import { hashPassword, signAuthToken, verifyPassword } from '../utils/auth.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors.js';

export interface RegisterDto {
  name: string;
  email: string;
  password: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface AuthService {
  register(input: RegisterDto): Promise<AuthResult>;
  login(input: LoginDto): Promise<AuthResult>;
  getProfile(userId: number): Promise<PublicUser>;
}

export function createAuthService(
  userRepo: UserRepository,
  jwtSecret: string,
  jwtExpiresIn: jwt.SignOptions['expiresIn'] = '24h',
): AuthService {
  function issueToken(user: PublicUser): string {
    return signAuthToken(
      { userId: user.id, email: user.email, role: user.role },
      jwtSecret,
      jwtExpiresIn,
    );
  }

  return {
    async register(input: RegisterDto): Promise<AuthResult> {
      const existing = await userRepo.findByEmail(input.email);
      if (existing) {
        throw new ConflictError('An account with this email already exists');
      }

      const passwordHash = await hashPassword(input.password);
      const user = await userRepo.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'user',
      });

      return { user, token: issueToken(user) };
    },

    async login(input: LoginDto): Promise<AuthResult> {
      const user = await userRepo.findByEmail(input.email);
      if (!user) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const valid = await verifyPassword(input.password, user.passwordHash);
      if (!valid) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const publicUser: PublicUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      };

      return { user: publicUser, token: issueToken(publicUser) };
    },

    async getProfile(userId: number): Promise<PublicUser> {
      const user = await userRepo.findById(userId);
      if (!user) {
        throw new NotFoundError('User not found');
      }
      return user;
    },
  };
}
