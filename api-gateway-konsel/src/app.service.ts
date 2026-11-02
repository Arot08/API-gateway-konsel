import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServiceRouteConfig } from './gateway/gateway.config.js';

@Injectable()
export class AppService {
  constructor(private readonly configService: ConfigService) { }

  getGatewayInfo() {
    const routes =
      this.configService.get<ServiceRouteConfig[]>('gateway.routes') || [];

    return {
      name: 'API Gateway Konsel',
      version: '1.0.0',
      description: 'API Gateway berbasis Express & NestJS dengan koneksi SQL Server',
      status: 'ONLINE',
      routes: routes.map((r) => ({
        prefix: r.path,
        target: r.target,
      })),
      // endpoints: {
      //   info: '/',
      //   health: '/health',
      //   databaseHealth: '/health/db',
      // },
    };
  }
}
