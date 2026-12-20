import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export type AuthRequest = Request & { userId?: string };

const JWT_SECRET = process.env.JWT_SECRET || 'buildestimate-dev-secret-change-me';

export const auth = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required.' });

  try {
    req.userId = (jwt.verify(token, JWT_SECRET) as { userId: string }).userId;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
};

export const createToken = (userId: string) => jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
