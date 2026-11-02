import { registerAs } from '@nestjs/config';
import type { config as SqlConfig } from 'mssql';

export const databaseConfig = registerAs('database', (): SqlConfig => {
  const config: SqlConfig = {
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME || 'master',
    user: process.env.DB_USER || undefined,
    password: process.env.DB_PASSWORD || undefined,
    domain: process.env.DB_DOMAIN || undefined,
    connectionTimeout: parseInt(
      process.env.DB_CONNECTION_TIMEOUT || '15000',
      10,
    ),
    requestTimeout: parseInt(process.env.DB_REQUEST_TIMEOUT || '15000', 10),
    options: {
      encrypt: process.env.DB_ENCRYPT !== 'false',
      trustServerCertificate:
        process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    },
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
      min: parseInt(process.env.DB_POOL_MIN || '0', 10),
      idleTimeoutMillis: parseInt(
        process.env.DB_POOL_IDLE_TIMEOUT || '30000',
        10,
      ),
    },
  };

  // Jika port ditentukan di .env, gunakan port langsung (koneksi TCP langsung)
  if (process.env.DB_PORT) {
    config.port = parseInt(process.env.DB_PORT, 10);
  } else if (process.env.DB_INSTANCE_NAME && config.options) {
    // Jika port tidak ada, gunakan instanceName (memerlukan service SQL Browser aktif)
    config.options.instanceName = process.env.DB_INSTANCE_NAME;
  }

  return config;
});
