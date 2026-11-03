import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString } from 'class-validator';

export class UpdateVillageAccessDto {
  @ApiProperty({
    example: ['01.2003', '01.2004'],
    description:
      'Daftar lengkap kode desa yang diotorisasi (akan menggantikan seluruh otorisasi sebelumnya)',
  })
  @IsArray()
  @IsString({ each: true })
  villageCodes!: string[];
}

