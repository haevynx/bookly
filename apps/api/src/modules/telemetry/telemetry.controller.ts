import { Body, Controller, HttpCode, HttpStatus, Logger, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { Public } from '../auth/decorators/public.decorator';
import { ReportClientErrorDto } from './dto/report-client-error.dto';

@ApiTags('Telemetry')
@Controller('telemetry')
export class TelemetryController {
  private readonly logger = new Logger(TelemetryController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('client-errors')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Ingest unhandled mobile/web client crash & error reports',
  })
  @ApiCreatedResponse({ description: 'Client error recorded' })
  async reportClientError(
    @Body() dto: ReportClientErrorDto,
  ): Promise<{ id: string }> {
    const created = await this.prisma.clientErrorLog.create({
      data: {
        platform: dto.platform,
        appVersion: dto.appVersion ?? null,
        screen: dto.screen ?? null,
        message: dto.message,
        stack: dto.stack ?? null,
        context: (dto.context ?? undefined) as Prisma.InputJsonValue | undefined,
      },
      select: { id: true },
    });

    this.logger.error(
      `[ClientError:${dto.platform}] ${dto.screen ?? 'unknown'} — ${dto.message}`,
    );

    return { id: created.id };
  }
}
