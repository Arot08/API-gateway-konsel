import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'gateway.routes') {
                return [
                  { path: '/api/v1/auth', target: 'http://localhost:3001' },
                ];
              }
              return null;
            },
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return gateway information', () => {
      const result = appController.getGatewayInfo();
      expect(result).toHaveProperty('name', 'API Gateway Konsel');
      expect(result).toHaveProperty('status', 'ONLINE');
    });
  });
});
