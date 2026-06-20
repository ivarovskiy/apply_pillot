import { randomUUID } from 'node:crypto';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiError } from '@applypilot/shared-types';
import type { HttpRequestLike, HttpResponseLike } from '../http/http.types';

/** Global filter that renders every error as the stable ApiError envelope. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<HttpResponseLike>();
    const request = ctx.getRequest<HttpRequestLike>();
    const traceId = randomUUID();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const { code, message } = this.describe(exception, status);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[${traceId}] ${request.method} ${request.url} -> ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ApiError = { error: { code, message, status, traceId } };
    response.status(status).json(body);
  }

  private describe(exception: unknown, status: number): { code: string; message: string } {
    const code = (HttpStatus[status] as string | undefined) ?? 'ERROR';
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      if (typeof res === 'string') return { code, message: res };
      const obj = res as { message?: string | string[]; error?: string; code?: string };
      const message = Array.isArray(obj.message)
        ? obj.message.join('; ')
        : (obj.message ?? obj.error ?? exception.message);
      // Allow callers to set an explicit machine code (e.g. VACANCY_DESCRIPTION_EMPTY).
      return { code: obj.code ?? code, message };
    }
    return { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' };
  }
}
