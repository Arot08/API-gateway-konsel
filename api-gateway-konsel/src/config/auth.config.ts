import { registerAs } from '@nestjs/config';

export const authConfig = registerAs('auth', () => {
  const jwtSecret = process.env.JWT_SECRET?.trim();
  const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET?.trim();

  if (!jwtSecret) {
    throw new Error(
      'Konfigurasi keamanan tidak lengkap: JWT_SECRET wajib diatur di environment (.env).',
    );
  }

  if (process.env.NODE_ENV === 'production' && jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET terlalu lemah untuk mode production (minimal 32 karakter acak).',
    );
  }

  return {
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
    jwtRefreshSecret: jwtRefreshSecret || jwtSecret,
    jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    oauthTokenExpiresIn: parseInt(
      process.env.OAUTH_TOKEN_EXPIRES_IN || '3600',
      10,
    ),
  };
});

