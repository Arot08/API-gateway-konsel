import { registerAs } from '@nestjs/config';

export interface ServiceRouteConfig {
  path: string;
  target: string;
  changeOrigin?: boolean;
}

export const gatewayConfig = registerAs('gateway', () => ({
  routes: [
    {
      path: '/api/v1/auth',
      target: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
      changeOrigin: true,
    },
    {
      path: '/api/v1/users',
      target: process.env.USER_SERVICE_URL || 'http://localhost:3002',
      changeOrigin: true,
    },
  ] as ServiceRouteConfig[],
}));
