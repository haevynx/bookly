import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { MailModule } from './common/mail/mail.module';
import {
  RequestIdMiddleware,
  type RequestWithId,
} from './common/middleware/request-id.middleware';
import { StorageModule } from './common/storage/storage.module';
import { type AppEnv, validateEnv } from './config/env.validation';
import { PrismaModule } from './database/prisma.module';
import { HealthModule } from './health/health.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AuthModule } from './modules/auth/auth.module';
import { BusinessAccessGuard } from './modules/auth/guards/business-access.guard';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { PlatformRolesGuard } from './modules/auth/guards/platform-roles.guard';
import { BookingsModule } from './modules/bookings/bookings.module';
import { BusinessesModule } from './modules/businesses/businesses.module';
import { ChatModule } from './modules/chat/chat.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { LoyaltyModule } from './modules/loyalty/loyalty.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PackagesModule } from './modules/packages/packages.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { SchedulesModule } from './modules/schedules/schedules.module';
import { ServicesModule } from './modules/services/services.module';
import { StaffModule } from './modules/staff/staff.module';
import { TelemetryModule } from './modules/telemetry/telemetry.module';
import { UsersModule } from './modules/users/users.module';
import { VouchersModule } from './modules/vouchers/vouchers.module';
import { WaitlistModule } from './modules/waitlist/waitlist.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnv, true>) => ({
        throttlers: [
          {
            ttl: configService.get('THROTTLE_TTL_MS', { infer: true }),
            limit: configService.get('THROTTLE_LIMIT', { infer: true }),
          },
        ],
        skipIf: () =>
          configService.get('NODE_ENV', { infer: true }) === 'test',
      }),
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnv, true>) => {
        const nodeEnv = configService.get('NODE_ENV', { infer: true });
        const logLevel = configService.get('LOG_LEVEL', { infer: true });

        return {
          pinoHttp: {
            level: nodeEnv === 'test' ? 'silent' : logLevel,
            genReqId: (req) => (req as RequestWithId).requestId ?? 'unknown',
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.password',
                'req.body.currentPassword',
                'req.body.newPassword',
                'req.body.refreshToken',
                'req.body.otp',
                'req.body.dataUrl',
                'req.body.imageDataUrl',
              ],
              censor: '[REDACTED]',
            },
            transport:
              nodeEnv === 'development'
                ? {
                    target: 'pino-pretty',
                    options: {
                      colorize: true,
                      singleLine: true,
                    },
                  }
                : undefined,
          },
        };
      },
    }),
    PrismaModule,
    MailModule,
    StorageModule,
    HealthModule,
    AuthModule,
    UsersModule,
    BusinessesModule,
    ServicesModule,
    StaffModule,
    SchedulesModule,
    BookingsModule,
    NotificationsModule,
    AnalyticsModule,
    ReviewsModule,
    FavoritesModule,
    VouchersModule,
    LoyaltyModule,
    MediaModule,
    WaitlistModule,
    TelemetryModule,
    ChatModule,
    PackagesModule,
  ],
  providers: [
    // Guard execution order: Rate Limit -> JWT Auth -> Platform RBAC -> Tenant Business RBAC
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PlatformRolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: BusinessAccessGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
