import type { NextFunction, Request, Response } from 'express';
import type { AuthTokenPayload, UserRole } from '../types/domain.js';
import { verifyAuthToken } from '../utils/auth.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

export function authenticate(jwtSecret: string) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization header');
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedError('Missing bearer token');
    }

    try {
      req.user = verifyAuthToken(token, jwtSecret);
      next();
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError('Insufficient permissions for this resource');
    }
    next();
  };
}

export function getAuthUser(req: AuthenticatedRequest): AuthTokenPayload {
  if (!req.user) {
    throw new UnauthorizedError();
  }
  return req.user;
}
