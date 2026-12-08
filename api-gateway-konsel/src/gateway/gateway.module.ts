import {
  MiddlewareConsumer,
  Module,
  NestModule,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';
import type { Response } from 'express';
import { ServiceRouteConfig } from './gateway.config.js';

@Module({})
export class GatewayModule implements NestModule {
  constructor(private readonly configService: ConfigService) {}

  configure(consumer: MiddlewareConsumer) {
    const routes =
      this.configService.get<ServiceRouteConfig[]>('gateway.routes') || [];

    for (const route of routes) {
      const proxy = createProxyMiddleware({
        target: route.target,
        changeOrigin: route.changeOrigin ?? true,
        on: {
          proxyReq: fixRequestBody,
          error: (err, _req, res) => {
            const expressRes = res as Response;
            if (!expressRes.headersSent) {
              expressRes.status(503).json({
                statusCode: 503,
                error: 'Service Unavailable',
                message: 'Layanan upstream sedang tidak dapat dijangkau.',
                ...(process.env.NODE_ENV !== 'production'
                  ? { detail: err.message }
                  : {}),
              });
            }
          },
        },
      });

      // Mendaftarkan proxy middleware pada prefix rute
      if (route.path === '/api/v1/auth') {
        consumer
          .apply(proxy)
          .exclude(
            'api/v1/auth/login',
            'api/v1/auth/refresh',
            'api/v1/auth/logout',
            'api/v1/auth/me',
          )
          .forRoutes(route.path);
      } else {
        consumer.apply(proxy).forRoutes(route.path);
      }
    }
  }
}
