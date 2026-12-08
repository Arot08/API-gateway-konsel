import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiExcludeController,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { DatabaseService } from '../database/database.service.js';
import { PrismaService } from '../database/prisma.service.js';

@ApiTags('Health & Monitoring')
@ApiExcludeController()
@Controller('health')
export class HealthController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly prismaService: PrismaService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Cek status kesehatan API Gateway dan Database',
    description:
      'Memeriksa status uptime API Gateway serta status konektivitas dasar tanpa membocorkan versi/detail internal server.',
  })
  @ApiResponse({
    status: 200,
    description: 'Status kesehatan sistem berhasil didapatkan',
  })
  async getHealth() {
    const [sqlServerHealth, mysqlHealth] = await Promise.all([
      this.dbService.checkConnection(),
      this.prismaService.checkConnection(),
    ]);

    const isAllConnected =
      sqlServerHealth.isConnected && mysqlHealth.isConnected;
    const isAnyConnected =
      sqlServerHealth.isConnected || mysqlHealth.isConnected;

    return {
      status: isAllConnected
        ? 'UP'
        : isAnyConnected
          ? 'PARTIAL_OUTAGE'
          : 'DOWN',
      gateway: {
        status: 'UP',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      databases: {
        sqlServer: {
          name: 'SQL Server (SISKEUDES)',
          isConnected: sqlServerHealth.isConnected,
        },
        mysql: {
          name: 'MySQL (Operational DB)',
          isConnected: mysqlHealth.isConnected,
        },
      },
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @ApiBearerAuth('JWT-Auth')
  @Get('db')
  @ApiOperation({
    summary: 'Cek koneksi database SQL Server dan MySQL Prisma secara spesifik (Khusus Admin)',
  })
  @ApiResponse({
    status: 200,
    description: 'Status latensi dan koneksi database',
  })
  async getDbHealth() {
    const [sqlServerHealth, mysqlHealth] = await Promise.all([
      this.dbService.checkConnection(),
      this.prismaService.checkConnection(),
    ]);

    const isProd = process.env.NODE_ENV === 'production';

    return {
      sqlServer: {
        isConnected: sqlServerHealth.isConnected,
        latencyMs: sqlServerHealth.latencyMs,
        ...(isProd
          ? {}
          : {
              serverInfo: sqlServerHealth.serverInfo,
              error: sqlServerHealth.error,
            }),
      },
      mysql: {
        isConnected: mysqlHealth.isConnected,
        latencyMs: mysqlHealth.latencyMs,
        ...(isProd ? {} : { error: mysqlHealth.error }),
      },
    };
  }
}
