import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';

@ApiTags('Info Gateway')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Informasi umum API Gateway Konsel',
    description: 'Menampilkan versi, status, rute proxy microservice, dan daftar endpoint',
  })
  @ApiResponse({
    status: 200,
    description: 'Informasi gateway berhasil didapatkan',
  })
  getGatewayInfo() {
    return this.appService.getGatewayInfo();
  }
}
