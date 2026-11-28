import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { BusinessAccessGuard } from './guards/business-access.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PlatformRolesGuard } from './guards/platform-roles.guard';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' }), JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
    PlatformRolesGuard,
    BusinessAccessGuard,
  ],
  exports: [
    AuthService,
    JwtAuthGuard,
    PlatformRolesGuard,
    BusinessAccessGuard,
  ],
})
export class AuthModule {}
