import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sql, { ConnectionPool, config as SqlConfig } from 'mssql';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: ConnectionPool | null = null;
  private connectingPromise: Promise<ConnectionPool | null> | null = null;
  private cachedDatabases: string[] | null = null;
  private cachedDatabasesExpiresAt: number = 0;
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

    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    const dbConfig = this.configService.get<SqlConfig>('database');

    if (!dbConfig) {
      this.logger.error('Konfigurasi database SQL Server tidak ditemukan.');
      return null;
    }

    this.connectingPromise = (async () => {
      try {
        this.logger.log(
          `Menghubungkan ke SQL Server di ${dbConfig.server}:${dbConfig.port}/${dbConfig.database}...`,
        );
        const newPool = new sql.ConnectionPool(dbConfig);
        newPool.on('error', (err) => {
          this.logger.warn(`SQL Server Pool Warning: ${err?.message || err}`);
          this.pool = null;
        });
        await newPool.connect();
        this.pool = newPool;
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
      } finally {
        this.connectingPromise = null;
      }
    })();

    return this.connectingPromise;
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
   * Mendeteksi apakah error berasal dari pemutusan koneksi/timeout SQL Server
   */
  private isConnectionError(error: any): boolean {
    const msg = (error?.message || '').toLowerCase();
    const code = error?.code || '';
    return (
      code === 'ECONNRESET' ||
      code === 'ETIMEOUT' ||
      code === 'ESOCKET' ||
      code === 'ECONNREFUSED' ||
      msg.includes('connection lost') ||
      msg.includes('connection is closed') ||
      msg.includes('failed to connect') ||
      msg.includes('closed') ||
      msg.includes('timeout')
    );
  }

  /**
   * Menjalankan query SQL dengan parameter binding (mencegah SQL Injection).
   * Otomatis melakukan reconnect dan retry sekali jika koneksi terputus.
   */
  async query<T = any>(
    queryText: string,
    params?: Record<string, any>,
  ): Promise<T[]> {
    try {
      return await this.rawQuery<T>(queryText, params);
    } catch (error: any) {
      if (this.isConnectionError(error)) {
        this.logger.warn(
          `Koneksi SQL Server terputus/timeout (${error?.message || error}). Me-reconnect dan mencoba ulang query...`,
        );
        this.pool = null;
        return await this.rawQuery<T>(queryText, params);
      }
      throw error;
    }
  }

  private async rawQuery<T = any>(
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
    try {
      return await this.rawExecuteProcedure<T>(procedureName, params);
    } catch (error: any) {
      if (this.isConnectionError(error)) {
        this.logger.warn(
          `Koneksi SQL Server terputus/timeout (${error?.message || error}). Me-reconnect dan mencoba ulang procedure...`,
        );
        this.pool = null;
        return await this.rawExecuteProcedure<T>(procedureName, params);
      }
      throw error;
    }
  }

  private async rawExecuteProcedure<T = any>(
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

  /**
   * Mendapatkan nama database default dari konfigurasi/env
   */
  getDefaultDatabase(): string {
    const configDb = this.configService.get<SqlConfig>('database');
    return configDb?.database || process.env.DB_NAME || '2025';
  }

  /**
   * Mengambil daftar nama database yang berstatus ONLINE di instance SQL Server.
   * Di-cache selama 60 detik untuk meminimalkan beban query katalog.
   */
  async getAvailableDatabases(forceRefresh = false): Promise<string[]> {
    if (
      !forceRefresh &&
      this.cachedDatabases &&
      Date.now() < this.cachedDatabasesExpiresAt
    ) {
      return this.cachedDatabases;
    }

    try {
      const rows = await this.query<{ name: string }>(
        'SELECT name FROM sys.databases WHERE state = 0 AND HAS_DBACCESS(name) = 1 ORDER BY name ASC;',
      );
      this.cachedDatabases = rows.map((r) => r.name);
      this.cachedDatabasesExpiresAt = Date.now() + 60_000;
      return this.cachedDatabases;
    } catch (error) {
      this.logger.warn(
        `Gagal membaca sys.databases: ${error instanceof Error ? error.message : error}`,
      );
      return this.cachedDatabases || [this.getDefaultDatabase()];
    }
  }

  /**
   * Menyelesaikan nama database berdasarkan parameter tahun anggaran.
   * Melakukan sanitasi ketat (mencegah SQL Injection nama identifier DB)
   * dan memverifikasi keberadaan database di SQL Server.
   */
  async resolveDatabaseName(tahun?: string): Promise<string> {
    const defaultDb = this.getDefaultDatabase();
    if (!tahun || !tahun.trim()) {
      return defaultDb;
    }

    const cleanTahun = tahun.trim();
    if (!/^\d{4}$/.test(cleanTahun)) {
      throw new BadRequestException(
        `Format parameter tahun "${tahun}" tidak valid. Parameter tahun harus berupa 4 digit angka (contoh: 2024, 2025).`,
      );
    }

    const available = await this.getAvailableDatabases();

    // 1. Cek prioritas format versi SISKEUDES: V2_{tahun}, V_{tahun}, atau akhiran _{tahun} (misal: V2_2026)
    const versionMatch = available.find(
      (db) =>
        db.toLowerCase() === `v2_${cleanTahun.toLowerCase()}` ||
        db.toLowerCase() === `v_${cleanTahun.toLowerCase()}` ||
        db.toLowerCase().endsWith(`_${cleanTahun.toLowerCase()}`),
    );
    if (versionMatch) {
      return versionMatch;
    }

    // 2. Cek kecocokan eksak (case-insensitive, misal: 2026)
    const exactMatch = available.find(
      (db) => db.toLowerCase() === cleanTahun.toLowerCase(),
    );
    if (exactMatch) {
      return exactMatch;
    }

    // 3. Cek apakah ada pola SISKEUDES_{tahun} atau serupa
    const patternMatch = available.find(
      (db) =>
        db.toLowerCase().includes(cleanTahun) &&
        (db.toLowerCase().includes('siskeudes') ||
          db.toLowerCase().includes('apbdes') ||
          db.toLowerCase().includes('konsel') ||
          db.toLowerCase().startsWith('v')),
    );
    if (patternMatch) {
      return patternMatch;
    }

    // 4. Jika tidak ditemukan, susun daftar database yang relevan untuk pesan error
    const relevantDbs = available
      .filter(
        (db) =>
          /^\d{4}$/.test(db) ||
          db.toLowerCase().includes('siskeudes') ||
          db.toLowerCase().includes('apbdes') ||
          db.toLowerCase().startsWith('v'),
      )
      .join(', ');

    throw new NotFoundException(
      `Database SISKEUDES untuk Tahun Anggaran ${cleanTahun} belum tersedia di server SQL Server. Database tahunan yang terdeteksi: [${relevantDbs || available.join(', ')}].`,
    );
  }

  /**
   * Helper untuk mendapatkan database prefix T-SQL ([nama_db].[dbo])
   */
  async getTablePrefix(
    tahun?: string,
  ): Promise<{ dbName: string; prefix: string }> {
    const dbName = await this.resolveDatabaseName(tahun);
    return {
      dbName,
      prefix: `[${dbName}].[dbo]`,
    };
  }
}
