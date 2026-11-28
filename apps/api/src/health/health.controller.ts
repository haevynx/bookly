import {
  Controller,
  Get,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import type { HealthCheckData } from '@bookly/shared-types';
import type { AppEnv } from '../config/env.validation';
import { PrismaService } from '../database/prisma.service';
import { Public } from '../modules/auth/decorators/public.decorator';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<AppEnv, true>,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Check API and PostgreSQL database health',
  })
  @ApiOkResponse({
    description: 'API and PostgreSQL database are healthy',
  })
  @ApiServiceUnavailableResponse({
    description: 'Database connection is unavailable',
  })
  async check(): Promise<HealthCheckData> {
    const database = await this.prisma.ping();

    const payload: HealthCheckData = {
      status: database.status === 'up' ? 'ok' : 'degraded',
      service: this.configService.get('APP_NAME', { infer: true }),
      version: this.configService.get('APP_VERSION', { infer: true }),
      uptimeSeconds: Math.floor(process.uptime()),
      database,
    };

    if (database.status === 'down') {
      throw new ServiceUnavailableException({
        code: 'DATABASE_UNAVAILABLE',
        message: 'PostgreSQL database is unreachable',
        details: [{ field: 'database', message: 'Connection check failed' }],
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
      });
    }

    return payload;
  }
}
