import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../database/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;
  let prismaService: { ping: jest.Mock };

  beforeEach(async () => {
    prismaService = {
      ping: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: prismaService },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'APP_NAME' ? 'bookly-api' : '0.1.0',
          },
        },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('returns ok status when PostgreSQL ping succeeds', async () => {
    prismaService.ping.mockResolvedValue({ status: 'up', latencyMs: 3 });

    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('bookly-api');
    expect(result.version).toBe('0.1.0');
    expect(result.database).toEqual({ status: 'up', latencyMs: 3 });
  });

  it('throws ServiceUnavailableException when PostgreSQL ping fails', async () => {
    prismaService.ping.mockResolvedValue({ status: 'down' });

    await expect(controller.check()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
