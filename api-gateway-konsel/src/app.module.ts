import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { authConfig } from './config/auth.config.js';
import { databaseConfig } from './config/database.config.js';
import { gatewayConfig } from './gateway/gateway.config.js';
import { DatabaseModule } from './database/database.module.js';
import { PrismaModule } from './database/prisma.module.js';
import { GatewayModule } from './gateway/gateway.module.js';
import { HealthController } from './health/health.controller.js';
import { ReferensiModule } from './referensi/referensi.module.js';
import { AnggaranModule } from './anggaran/anggaran.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ApplicationModule } from './modules/application/application.module.js';
import { OrganizationModule } from './modules/organization/organization.module.js';
import { UserModule } from './modules/user/user.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, gatewayConfig, authConfig],
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000, // 1 menit
        limit: parseInt(process.env.RATE_LIMIT_DEFAULT || '120', 10),
      },
    ]),
    DatabaseModule,
    PrismaModule,
    AuthModule,
    OrganizationModule,
    ApplicationModule,
    UserModule,
    GatewayModule,
    ReferensiModule,
    AnggaranModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
