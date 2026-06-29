import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { AppLogger } from '../logger/logger.service';

/**
 * Attaches a unique requestId to every incoming request and logs:
 *   - Incoming: method, path, IP
 *   - Outgoing: status code, duration
 *
 * If TenantGuard has already attached organizationId to the request, it is
 * included in the log so every line is traceable back to a tenant.
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: AppLogger) {}

  use(req: Request & { requestId?: string; organizationId?: string }, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    req.requestId = requestId;
    const start = Date.now();

    res.on('finish', () => {
      const durationMs = Date.now() - start;
      this.logger.log(`${req.method} ${req.path} ${res.statusCode}`, {
        requestId,
        organizationId: req.organizationId,
        userId: (req as any).user?.id,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs,
        ip: req.ip,
      });
    });

    next();
  }
}
