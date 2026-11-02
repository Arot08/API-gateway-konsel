import { registerAs } from '@nestjs/config';

export const authConfig = registerAs('auth', () => ({
  jwtSecret:
    process.env.JWT_SECRET || 'ksl_gateway_jwt_secret_key_2026_default_fallback',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    'ksl_gateway_refresh_secret_key_2026_default_fallback',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  oauthTokenExpiresIn: parseInt(
    process.env.OAUTH_TOKEN_EXPIRES_IN || '3600',
    10,
  ),
}));

