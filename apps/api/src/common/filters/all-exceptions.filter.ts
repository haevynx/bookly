import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ApiErrorDetail, ApiErrorResponse } from '@bookly/shared-types';
import type { Response } from 'express';
import type { RequestWithId } from '../middleware/request-id.middleware';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const { statusCode, code, message, details } =
      this.normalizeException(exception);

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        {
          requestId: request.requestId,
          path: request.url,
          method: request.method,
          err: exception,
        },
        message,
      );
    }

    const body: ApiErrorResponse = {
      error: {
        code,
        message,
        details,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId: request.requestId ?? 'unknown',
        path: request.url,
      },
    };

    response.status(statusCode).json(body);
  }

  private normalizeException(exception: unknown): {
    statusCode: number;
    code: string;
    message: string;
    details: ApiErrorDetail[];
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        return {
          statusCode,
          code: this.defaultCodeForStatus(statusCode),
          message: exceptionResponse,
          details: [],
        };
      }

      const responseObj = exceptionResponse as Record<string, unknown>;
      const rawMessage = responseObj.message;

      if (Array.isArray(rawMessage)) {
        const details: ApiErrorDetail[] = rawMessage.map((item) => {
          if (typeof item === 'object' && item !== null && 'message' in item) {
            return item as ApiErrorDetail;
          }
          return { message: String(item) };
        });

        return {
          statusCode,
          code:
            typeof responseObj.code === 'string'
              ? responseObj.code
              : 'VALIDATION_ERROR',
          message: 'Validation failed',
          details,
        };
      }

      return {
        statusCode,
        code:
          typeof responseObj.code === 'string'
            ? responseObj.code
            : this.defaultCodeForStatus(statusCode),
        message:
          typeof rawMessage === 'string' ? rawMessage : exception.message,
        details: Array.isArray(responseObj.details)
          ? (responseObj.details as ApiErrorDetail[])
          : [],
      };
    }

    // Raw PostgreSQL error surfaced via Prisma (e.g. 23P01 exclusion_violation)
    if (this.hasPgCode(exception, '23P01')) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: 'BOOKING_SLOT_UNAVAILABLE',
        message:
          'Khung giờ bạn chọn vừa có người đặt. Vui lòng chọn khung giờ khác.',
        details: [],
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.mapPrismaKnownError(exception);
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal error occurred',
      details: [],
    };
  }

  private mapPrismaKnownError(error: Prisma.PrismaClientKnownRequestError): {
    statusCode: number;
    code: string;
    message: string;
    details: ApiErrorDetail[];
  } {
    switch (error.code) {
      case 'P2002':
        return {
          statusCode: HttpStatus.CONFLICT,
          code: 'RESOURCE_CONFLICT',
          message: 'A record with this unique value already exists',
          details: [],
        };
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          code: 'RESOURCE_NOT_FOUND',
          message: 'Requested resource was not found',
          details: [],
        };
      case 'P2003':
        return {
          statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
          code: 'INVALID_REFERENCE',
          message: 'Referenced resource does not exist or cannot be removed',
          details: [],
        };
      default:
        return {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          code: 'DATABASE_ERROR',
          message: 'A database error occurred',
          details: [],
        };
    }
  }

  private hasPgCode(exception: unknown, pgCode: string): boolean {
    if (typeof exception !== 'object' || exception === null) {
      return false;
    }
    const candidate = exception as {
      code?: unknown;
      message?: unknown;
      meta?: { code?: unknown; message?: unknown };
    };
    if (candidate.code === pgCode || candidate.meta?.code === pgCode) {
      return true;
    }
    const combinedMsg = [candidate.message, candidate.meta?.message]
      .filter((m): m is string => typeof m === 'string')
      .join(' ');
    return (
      combinedMsg.includes(pgCode) ||
      (pgCode === '23P01' &&
        combinedMsg.includes('bookings_no_overlapping_staff_slot'))
    );
  }

  private defaultCodeForStatus(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'RESOURCE_NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'UNPROCESSABLE_ENTITY';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMIT_EXCEEDED';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'SERVICE_UNAVAILABLE';
      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }
}
