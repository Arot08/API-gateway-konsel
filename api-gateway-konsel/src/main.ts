import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { ReferensiModule } from './referensi/referensi.module.js';
import { AnggaranModule } from './anggaran/anggaran.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ApplicationModule } from './modules/application/application.module.js';
import { UserModule } from './modules/user/user.module.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const isProd = process.env.NODE_ENV === 'production';

  // Nonaktifkan header X-Powered-By Express
  app.disable('x-powered-by');

  // Konfigurasi trust proxy secara eksplisit (hanya aktif jika di belakang reverse proxy tepercaya)
  const trustProxy = process.env.TRUST_PROXY?.trim();
  if (trustProxy) {
    if (trustProxy === 'true') {
      app.set('trust proxy', 1);
    } else if (/^\d+$/.test(trustProxy)) {
      app.set('trust proxy', parseInt(trustProxy, 10));
    } else if (trustProxy !== 'false') {
      app.set('trust proxy', trustProxy);
    }
  }

  // HTTP Security Headers (Helmet)
  const enableSwagger = !isProd || process.env.ENABLE_SWAGGER === 'true';
  app.use(
    helmet({
      // Izinkan inline script/style Swagger UI hanya saat Swagger diaktifkan
      contentSecurityPolicy: enableSwagger ? false : undefined,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // Global Validation Pipe untuk DTO payload & query parameters
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // Mengaktifkan CORS berbasis whitelist origin (tidak pernah '*' bersamaan dengan credentials: true)
  const configuredOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const allowedOrigins =
    configuredOrigins.length > 0
      ? configuredOrigins
      : isProd
        ? []
        : [
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost:3000',
            'http://127.0.0.1:3000',
          ];

  app.enableCors({
    origin: (origin, callback) => {
      // Izinkan request non-browser (server-to-server, curl, Postman) yang tidak mengirim Origin
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      logger.warn(`CORS menolak request dari origin tidak terdaftar: ${origin}`);
      return callback(new Error('Origin tidak diizinkan oleh kebijakan CORS'));
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  if (enableSwagger) {
    // =========================================================================
    // 1. DOKUMENTASI SWAGGER: KHUSUS SISKEUDES 2025 (/docs/siskeudes)
    // =========================================================================
  const siskeudesSwaggerConfig = new DocumentBuilder()
    .setTitle('API SISKEUDES 2025 - Kab. Konawe Selatan')
    .setDescription(
      'Dokumentasi resmi OpenAPI khusus layanan integrasi data SISKEUDES (Sistem Keuangan Desa) Kabupaten Konawe Selatan Tahun Anggaran 2025: Master Wilayah, Kecamatan, Desa, Profil Aparatur, Pagu APBDes, dan Realisasi Belanja.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Masukkan Access Token Bearer dari /api/v1/auth/login atau /api/v1/oauth/token',
      },
      'JWT-Auth',
    )
    .addTag(
      'Master Wilayah (Kecamatan & Desa)',
      'Layanan data master Kecamatan dan Desa Kabupaten Konawe Selatan (Database 2025)',
    )
    .addTag(
      'Pagu & Anggaran APBDes',
      'Layanan data pagu dan agregasi APBDes SISKEUDES: Pendapatan (Akun 4), Belanja Bidang 1-5 (Akun 5), dan Sumber Dana (DD/DDS, ADD, PAD, PBH, PBK, dll)',
    )
    .addTag(
      'Referensi Wilayah',
      'Layanan data referensi SQL Server (Kabupaten, Kota, dll)',
    )
    .build();

  const siskeudesCustomOptions = {
    customSiteTitle: 'API SISKEUDES 2025 - Kab. Konawe Selatan',
    customCss: `
      .swagger-ui .topbar {
        background-color: #0f172a;
        border-bottom: 3px solid #10b981;
        padding: 12px 0;
      }
      .swagger-ui .topbar-wrapper a svg,
      .swagger-ui .topbar-wrapper a span {
        display: none !important;
      }
      .swagger-ui .topbar-wrapper a::after {
        content: '🏛️ API SISKEUDES 2025 - Kab. Konawe Selatan';
        color: #ffffff;
        font-size: 1.15rem;
        font-weight: 700;
        letter-spacing: 0.5px;
      }
    `,
  };

  const siskeudesDocument = SwaggerModule.createDocument(
    app,
    siskeudesSwaggerConfig,
    {
      include: [ReferensiModule, AnggaranModule],
    },
  );
  SwaggerModule.setup('docs/siskeudes', app, siskeudesDocument, siskeudesCustomOptions);
  SwaggerModule.setup('api-docs/siskeudes', app, siskeudesDocument, siskeudesCustomOptions);

  // =========================================================================
  // 2. DOKUMENTASI SWAGGER: KHUSUS APLIKASI LAIN & OPD (/docs/applain)
  // =========================================================================
  const applainSwaggerConfig = new DocumentBuilder()
    .setTitle('API Layanan Aplikasi Eksternal & OPD - Kab. Konawe Selatan')
    .setDescription(
      'Dokumentasi OpenAPI untuk penukaran token OAuth 2.0 (RFC 6749), registrasi aplikasi pihak ketiga, IP Whitelist, dan layanan integrasi antar-aplikasi Organisasi Perangkat Daerah (OPD).',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan Access Token Bearer',
      },
      'JWT-Auth',
    )
    .addTag(
      'OAuth 2.0 Token (Aplikasi Eksternal)',
      'Layanan penukaran token standar RFC 6749 untuk aplikasi desa / OPD',
    )
    .addTag(
      'Manajemen Registrasi Aplikasi Eksternal',
      'Pendaftaran aplikasi pihak ketiga, IP Whitelist, dan otorisasi desa',
    )
    .build();

  const applainCustomOptions = {
    customSiteTitle: 'API Layanan Aplikasi Lain & OPD - Konsel',
    customCss: `
      .swagger-ui .topbar {
        background-color: #0f172a;
        border-bottom: 3px solid #8b5cf6;
        padding: 12px 0;
      }
      .swagger-ui .topbar-wrapper a svg,
      .swagger-ui .topbar-wrapper a span {
        display: none !important;
      }
      .swagger-ui .topbar-wrapper a::after {
        content: '🌐 API Layanan Eksternal & OPD - Konawe Selatan';
        color: #ffffff;
        font-size: 1.15rem;
        font-weight: 700;
        letter-spacing: 0.5px;
      }
    `,
  };

  const applainDocument = SwaggerModule.createDocument(
    app,
    applainSwaggerConfig,
    {
      include: [ApplicationModule, AuthModule],
    },
  );
  SwaggerModule.setup('docs/applain', app, applainDocument, applainCustomOptions);
  SwaggerModule.setup('api-docs/applain', app, applainDocument, applainCustomOptions);

  // =========================================================================
  // 3. DOKUMENTASI SWAGGER: PORTAL UTAMA GATEWAY (/docs)
  // =========================================================================
  const mainSwaggerConfig = new DocumentBuilder()
    .setTitle('API Gateway Konsel - Portal Utama')
    .setDescription(
      'Portal utama dokumentasi interaktif OpenAPI / Swagger untuk layanan API Gateway Kabupaten Konawe Selatan (Autentikasi, OAuth 2.0, Manajemen Aplikasi, dan Pengguna). Khusus endpoint integrasi SISKEUDES dipisahkan di: /docs/siskeudes.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Masukkan Access Token JWT (Bearer Token) dari endpoint /api/v1/auth/login atau /api/v1/oauth/token',
      },
      'JWT-Auth',
    )
    .addTag('Info Gateway', 'Informasi umum gateway dan routing microservice')
    .addTag(
      'Autentikasi Dashboard',
      'Layanan autentikasi pengguna internal dashboard (Login, Refresh, Logout, Profil)',
    )
    .addTag(
      'OAuth 2.0 Token (Aplikasi Eksternal)',
      'Layanan penukaran token standar RFC 6749 untuk aplikasi desa / OPD',
    )
    .addTag(
      'Manajemen Registrasi Aplikasi Eksternal',
      'Pendaftaran aplikasi pihak ketiga, IP Whitelist, dan otorisasi desa',
    )
    .addTag(
      'Manajemen Pengguna & Peran Dashboard',
      'Layanan manajemen akun pengguna, penetapan peran, dan hak akses menu client',
    )
    .build();

  const mainCustomOptions = {
    customSiteTitle: 'API Gateway Konsel - Portal Utama Dokumentasi',
    customCss: `
      .swagger-ui .topbar {
        background-color: #0f172a;
        border-bottom: 3px solid #2563eb;
        padding: 12px 0;
      }
      .swagger-ui .topbar-wrapper a svg,
      .swagger-ui .topbar-wrapper a span {
        display: none !important;
      }
      .swagger-ui .topbar-wrapper a::after {
        content: '🏛️ Portal API Gateway Kabupaten Konawe Selatan';
        color: #ffffff;
        font-size: 1.15rem;
        font-weight: 700;
        letter-spacing: 0.5px;
      }
    `,
  };

  const mainDocument = SwaggerModule.createDocument(
    app,
    mainSwaggerConfig,
    {
      include: [AppModule, AuthModule, ApplicationModule, UserModule],
    },
  );
  SwaggerModule.setup('docs', app, mainDocument, mainCustomOptions);
  SwaggerModule.setup('api-docs', app, mainDocument, mainCustomOptions);
  }

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.log(`API Gateway siap berjalan di: http://localhost:${port}`);
  if (enableSwagger) {
    logger.log(`Swagger Portal Utama   : http://localhost:${port}/docs`);
    logger.log(`Swagger Khusus SISKEUDES: http://localhost:${port}/docs/siskeudes`);
    logger.log(`Swagger Aplikasi Lain  : http://localhost:${port}/docs/applain`);
  }
}
await bootstrap();
