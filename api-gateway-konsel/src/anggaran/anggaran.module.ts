import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AnggaranController } from './anggaran.controller.js';
import { AnggaranService } from './anggaran.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AnggaranController],
  providers: [AnggaranService],
  exports: [AnggaranService],
})
export class AnggaranModule {}

