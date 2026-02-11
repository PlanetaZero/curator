/**
 * Middleware de autenticación simple
 * 
 * Usa token básico para proteger endpoints
 */

import { Request, Response, NextFunction } from 'express';

const AUTH_TOKEN = process.env.AUTH_TOKEN || 'change-me-in-production';

/**
 * Middleware de autenticación por token
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Permitir endpoints públicos sin auth
  const publicPaths = ['/api/batches/upload', '/api/batches/:id/status'];
  const isPublic = publicPaths.some(path => {
    const pattern = path.replace(':id', '[^/]+');
    return new RegExp(`^${pattern}$`).test(req.path);
  });

  if (isPublic) {
    return next();
  }

  // Verificar token en header
  const token = req.headers.authorization?.replace('Bearer ', '') || 
                req.headers['x-api-token'] as string;

  if (!token || token !== AUTH_TOKEN) {
    res.status(401).json({
      success: false,
      error: 'No autorizado',
    });
    return;
  }

  next();
}
