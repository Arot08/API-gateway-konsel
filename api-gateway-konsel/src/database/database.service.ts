import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sql, { ConnectionPool, config as SqlConfig } from 'mssql';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: ConnectionPool | null = null;
  public readonly sql = sql;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.disconnect();
  }

  /**
   * Menginisialisasi koneksi pool ke database SQL Server
   */
  async connect(): Promise<ConnectionPool | null> {
    if (this.pool && this.pool.connected) {
      return this.pool;
    }

    const dbConfig = this.configService.get<SqlConfig>('database');

    if (!dbConfig) {
      this.logger.error('Konfigurasi database SQL Server tidak ditemukan.');
      return null;
    }

    try {
      this.logger.log(
        `Menghubungkan ke SQL Server di ${dbConfig.server}:${dbConfig.port}/${dbConfig.database}...`,
      );
      this.pool = new sql.ConnectionPool(dbConfig);
      await this.pool.connect();
      this.logger.log('Koneksi ke database SQL Server berhasil terhubung.');
      return this.pool;
    } catch (error) {
      this.logger.warn(
        `Gagal terhubung ke SQL Server: ${error instanceof Error ? error.message : error}`,
      );
      this.logger.warn(
        'Aplikasi tetap berjalan. Pastikan service SQL Server aktif dan variabel di .env sudah sesuai.',
      );
      return null;
    }
  }

  /**
   * Menutup koneksi pool SQL Server dengan aman
   */
  async disconnect(): Promise<void> {
    if (this.pool) {
      try {
        await this.pool.close();
        this.logger.log('Koneksi SQL Server berhasil ditutup.');
      } catch (error) {
        this.logger.error(
          `Gagal menutup koneksi SQL Server: ${error instanceof Error ? error.message : error}`,
        );
      } finally {
        this.pool = null;
      }
    }
  }

  /**
   * Mendapatkan instance ConnectionPool aktif.
   * Mencoba reconnect jika koneksi sebelumnya terputus.
   */
  async getPool(): Promise<ConnectionPool> {
    if (!this.pool || !this.pool.connected) {
      const connectedPool = await this.connect();
      if (!connectedPool) {
        throw new Error(
          'Tidak dapat terhubung ke SQL Server. Periksa konfigurasi dan status server database.',
        );
      }
      return connectedPool;
    }
    return this.pool;
  }

  /**
   * Menjalankan query SQL dengan parameter binding (mencegah SQL Injection).
   * Contoh: query('SELECT * FROM Users WHERE id = @id', { id: 1 })
   */
  async query<T = any>(
    queryText: string,
    params?: Record<string, any>,
  ): Promise<T[]> {
    const pool = await this.getPool();
    const request = pool.request();

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === null || value === undefined) {
          request.input(key, sql.Variant, null);
        } else if (typeof value === 'number') {
          if (Number.isInteger(value)) {
            request.input(key, sql.Int, value);
          } else {
            request.input(key, sql.Float, value);
          }
        } else if (typeof value === 'boolean') {
          request.input(key, sql.Bit, value);
        } else if (value instanceof Date) {
          request.input(key, sql.DateTime, value);
        } else if (Buffer.isBuffer(value)) {
          request.input(key, sql.VarBinary, value);
        } else {
          request.input(key, sql.NVarChar, String(value));
        }
      }
    }

    const result = await request.query<T>(queryText);
    return result.recordset || [];
  }

  /**
   * Menjalankan Stored Procedure di SQL Server
   */
  async executeProcedure<T = any>(
    procedureName: string,
    params?: Record<string, any>,
  ): Promise<T[]> {
    const pool = await this.getPool();
    const request = pool.request();

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === null || value === undefined) {
          request.input(key, sql.Variant, null);
        } else if (typeof value === 'number') {
          if (Number.isInteger(value)) {
            request.input(key, sql.Int, value);
          } else {
            request.input(key, sql.Float, value);
          }
        } else if (typeof value === 'boolean') {
          request.input(key, sql.Bit, value);
        } else if (value instanceof Date) {
          request.input(key, sql.DateTime, value);
        } else {
          request.input(key, sql.NVarChar, String(value));
        }
      }
    }

    const result = await request.execute<T>(procedureName);
    return result.recordset || [];
  }

  /**
   * Mengecek status kesehatan koneksi database dan latensi
   */
  async checkConnection(): Promise<{
    isConnected: boolean;
    latencyMs?: number;
    serverInfo?: string;
    error?: string;
  }> {
    const startTime = Date.now();
    try {
      const pool = await this.getPool();
      const result = await pool.request().query<{ version: string }>(
        'SELECT @@VERSION AS version;',
      );
      const latencyMs = Date.now() - startTime;
      const version = result.recordset[0]?.version || 'SQL Server';

      return {
        isConnected: true,
        latencyMs,
        serverInfo: version.split('\n')[0],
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
