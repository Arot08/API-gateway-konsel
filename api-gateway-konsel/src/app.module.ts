import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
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
import { UserModule } from './modules/user/user.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, gatewayConfig, authConfig],
    }),
    DatabaseModule,
    PrismaModule,
    AuthModule,
    ApplicationModule,
    UserModule,
    GatewayModule,
    ReferensiModule,
    AnggaranModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
