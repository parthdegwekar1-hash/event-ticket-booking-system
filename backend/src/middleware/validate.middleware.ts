import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors.js';
import { positiveIntParamSchema } from '../utils/validators.js';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid request body', parsed.error.flatten());
    }
    req.body = parsed.data;
    next();
  };
}

export function parseIdParam(rawId: string | string[] | undefined): number {
  const value = Array.isArray(rawId) ? rawId[0] : rawId;
  const parsed = positiveIntParamSchema.safeParse(value);
  if (!parsed.success) {
    throw new ValidationError('Invalid ID parameter');
  }
  return parsed.data;
}
