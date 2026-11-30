import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtStrategy } from '../../common/strategies/jwt.strategy.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { OrganizationAccessGuard } from '../../common/guards/organization-access.guard.js';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard.js';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: '15m',
        },
      }),
    }),
  ],
  providers: [
    JwtStrategy,
    JwtAuthGuard,
    CompanyUserGuard,
    RolesGuard,
    OrganizationAccessGuard,
    SuperAdminGuard,
  ],
  exports: [
    PassportModule,
    JwtModule,
    JwtStrategy,
    JwtAuthGuard,
    CompanyUserGuard,
    RolesGuard,
    OrganizationAccessGuard,
    SuperAdminGuard,
  ],
})
export class AuthModule {}
