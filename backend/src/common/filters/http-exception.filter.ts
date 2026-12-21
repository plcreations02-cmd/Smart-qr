import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { sanitizeErrorMessage } from '../../config/env.config';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = 'Internal server error';
    let errorName = HttpStatus[statusCode] ?? 'Error';

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'string') {
        message = sanitizeErrorMessage(exceptionResponse);
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const body = exceptionResponse as Record<string, unknown>;
        if (Array.isArray(body.message)) {
          message = body.message.map((item) => sanitizeErrorMessage(item));
        } else if (typeof body.message === 'string') {
          message = sanitizeErrorMessage(body.message);
        }
        if (typeof body.error === 'string') {
          errorName = body.error;
        }
      }
    } else if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const safePath = (request.path || request.url || '').split('?')[0];
      const safeMessage = sanitizeErrorMessage(exception)
        .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
        .replace(/\b(token|secret|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]');
      this.logger.error(`Unhandled error on ${request.method} ${safePath}: ${safeMessage}`);
    }

    response.status(statusCode).json({
      statusCode,
      error: errorName,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
