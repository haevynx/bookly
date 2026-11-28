import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
} from '@bookly/shared-types';
import type { Response } from 'express';
import { Observable, map } from 'rxjs';
import type { RequestWithId } from '../middleware/request-id.middleware';

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    [key: string]: unknown;
  };
}

function isPaginatedResult(value: unknown): value is PaginatedResult<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate.items) &&
    typeof candidate.pagination === 'object' &&
    candidate.pagination !== null
  );
}

@Injectable()
export class ResponseTransformInterceptor<T>
  implements
    NestInterceptor<
      T,
      ApiSuccessResponse<T> | ApiPaginatedResponse<unknown> | undefined
    >
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<
    ApiSuccessResponse<T> | ApiPaginatedResponse<unknown> | undefined
  > {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const requestId = request.requestId ?? 'unknown';

    return next.handle().pipe(
      map((payload) => {
        if (
          response.statusCode === HttpStatus.NO_CONTENT ||
          payload === undefined
        ) {
          return undefined;
        }

        const timestamp = new Date().toISOString();

        if (isPaginatedResult(payload)) {
          return {
            data: payload.items,
            meta: {
              ...payload.pagination,
              timestamp,
              requestId,
            },
          };
        }

        return {
          data: payload,
          meta: {
            timestamp,
            requestId,
          },
        };
      }),
    );
  }
}
