import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Global Validation Pipe untuk DTO payload & query parameters
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // Mengaktifkan CORS (Express CORS middleware bawaan)
  app.enableCors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Konfigurasi Swagger OpenAPI Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('API Gateway Konsel')
    .setDescription(
      'Dokumentasi interaktif OpenAPI / Swagger untuk API Gateway Konsel, Layanan OAuth 2.0, dan Database SQL Server SISKEUDES Kabupaten Konawe Selatan',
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
      'Master Wilayah (Kecamatan & Desa)',
      'Layanan data master Kecamatan dan Desa Kabupaten Konawe Selatan (Database 2025)',
    )
    .addTag(
      'Referensi Wilayah',
      'Layanan data referensi SQL Server (Kabupaten, Kota, dll)',
    )
    .build();
  const customOptions = {
    customSiteTitle: 'API Gateway Konsel - Dokumentasi API',
    customCss: `
      /* Warna background bar header */
      .swagger-ui .topbar {
        background-color: #0f172a;
        border-bottom: 2px solid #2563eb;
        padding: 12px 0;
      }
      /* Sembunyikan logo Swagger bawaan */
      .swagger-ui .topbar-wrapper a svg,
      .swagger-ui .topbar-wrapper a span {
        display: none !important;
      }
      /* Tampilkan teks judul / branding Anda */
      .swagger-ui .topbar-wrapper a::after {
        content: '🏛️ API Konawe Selatan';
        color: #ffffff;
        font-size: 1.15rem;
        font-weight: 700;
        letter-spacing: 0.5px;
      }
    `,
  };
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, customOptions);
  SwaggerModule.setup('api-docs', app, document, customOptions);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.log(`API Gateway siap berjalan di: http://localhost:${port}`);
  logger.log(`Swagger UI Dokumentasi: http://localhost:${port}/docs`);
  logger.log(`Info Gateway: http://localhost:${port}/`);
  // logger.log(`Health & DB Check: http://localhost:${port}/health`);
  // logger.log(`Ref Kab/Kota API: http://localhost:${port}/api/ref-kab-kota`);
}
await bootstrap();
