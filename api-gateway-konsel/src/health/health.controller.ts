import { Controller, Get } from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiExcludeController,
} from '@nestjs/swagger';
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
      'Memeriksa status uptime API Gateway serta status konektivitas pool SQL Server dan MySQL Prisma',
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
          name: 'SQL Server (SISKEUDES 2025)',
          ...sqlServerHealth,
        },
        mysql: {
          name: 'MySQL (Prisma Operational DB)',
          ...mysqlHealth,
        },
      },
    };
  }

  @Get('db')
  @ApiOperation({
    summary: 'Cek koneksi database SQL Server dan MySQL Prisma secara spesifik',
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

    return {
      sqlServer: sqlServerHealth,
      mysql: mysqlHealth,
    };
  }
}
