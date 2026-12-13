import { Router } from 'express';
import {
  authenticate,
  getAuthUser,
  type AuthenticatedRequest,
} from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import type { AuthService, LoginDto, RegisterDto } from '../services/auth.service.js';
import { loginSchema, registerSchema } from '../utils/validators.js';

export function createAuthRouter(authService: AuthService, jwtSecret: string): Router {
  const router = Router();

  router.post('/register', validateBody(registerSchema), async (req, res) => {
    const result = await authService.register(req.body as RegisterDto);
    res.status(201).json(result);
  });

  router.post('/login', validateBody(loginSchema), async (req, res) => {
    const result = await authService.login(req.body as LoginDto);
    res.status(200).json(result);
  });

  router.get('/me', authenticate(jwtSecret), async (req: AuthenticatedRequest, res) => {
    const { userId } = getAuthUser(req);
    const user = await authService.getProfile(userId);
    res.status(200).json({ user });
  });

  return router;
}
