import { Injectable, LoggerService as NestLoggerService, Scope } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface LogContext {
  requestId?: string;
  organizationId?: string;
  userId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  [key: string]: unknown;
}

/**
 * Structured JSON logger.
 *
 * In production every log line is a JSON object that can be shipped to
 * CloudWatch / Datadog and filtered by requestId or organizationId — the two
 * most common axes for debugging multi-tenant SaaS issues.
 *
 * In development it prints a human-readable line instead.
 */
@Injectable()
export class AppLogger implements NestLoggerService {
  private isDev = process.env.NODE_ENV !== 'production';

  private emit(level: string, message: string, context?: LogContext): void {
    const entry = {
      level,
      ts: new Date().toISOString(),
      message,
      ...context,
    };

    if (this.isDev) {
      const ctx = context
        ? ` [${context.requestId ?? '–'}] ${context.organizationId ? `org:${context.organizationId} ` : ''}`
        : '';
      console.log(`[${level.toUpperCase()}]${ctx}${message}`);
    } else {
      process.stdout.write(JSON.stringify(entry) + '\n');
    }
  }

  log(message: string, context?: LogContext | string): void {
    this.emit('info', message, typeof context === 'string' ? { context } : context);
  }

  error(message: string, trace?: string, context?: LogContext | string): void {
    this.emit('error', message, {
      ...(typeof context === 'string' ? { context } : context),
      ...(trace && { trace }),
    });
  }

  warn(message: string, context?: LogContext | string): void {
    this.emit('warn', message, typeof context === 'string' ? { context } : context);
  }

  debug(message: string, context?: LogContext | string): void {
    if (this.isDev) {
      this.emit('debug', message, typeof context === 'string' ? { context } : context);
    }
  }

  verbose(message: string, context?: LogContext | string): void {
    this.emit('verbose', message, typeof context === 'string' ? { context } : context);
  }
}
