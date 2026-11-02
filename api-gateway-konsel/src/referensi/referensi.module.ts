import { Module } from '@nestjs/common';
import { DesaController } from './desa.controller.js';
import { KecamatanController } from './kecamatan.controller.js';
import { ReferensiController } from './referensi.controller.js';
import { ReferensiService } from './referensi.service.js';

@Module({
  controllers: [
    KecamatanController,
    DesaController,
    ReferensiController,
  ],
  providers: [ReferensiService],
  exports: [ReferensiService],
})
export class ReferensiModule {}
