import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { createPool, type Pool } from 'mariadb';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private pool: Pool | null = null;

  constructor(private readonly configService: ConfigService) {
    const dbUrl =
      configService.get<string>('DATABASE_URL') || process.env.DATABASE_URL;

    if (!dbUrl) {
      throw new Error(
        'DATABASE_URL wajib dikonfigurasi di environment (.env) sebelum menjalankan aplikasi.',
      );
    }

    const parsed = new URL(dbUrl);
    const pool = createPool({
      host: parsed.hostname || 'localhost',
      port: parsed.port ? parseInt(parsed.port, 10) : 3306,
      user: decodeURIComponent(parsed.username || 'root'),
      password: decodeURIComponent(parsed.password || ''),
      database: parsed.pathname.replace(/^\//, '') || 'api_siskeudes',
      connectionLimit: 10,
    });

    const adapter = new PrismaMariaDb(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log(
        'Koneksi ke database operasional MySQL (Prisma) berhasil terhubung.',
      );
    } catch (error) {
      this.logger.error(
        `Gagal menghubungkan ke database MySQL: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.$disconnect();
      if (this.pool) {
        await this.pool.end();
      }
      this.logger.log('Koneksi database operasional MySQL berhasil ditutup.');
    } catch (error) {
      this.logger.error(
        `Gagal menutup koneksi database MySQL: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  /**
   * Health check koneksi database operasional MySQL
   */
  async checkConnection(): Promise<{
    isConnected: boolean;
    latencyMs?: number;
    error?: string;
  }> {
    const startTime = Date.now();
    try {
      await this.$queryRawUnsafe('SELECT 1');
      return {
        isConnected: true,
        latencyMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        isConnected: false,
        latencyMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

