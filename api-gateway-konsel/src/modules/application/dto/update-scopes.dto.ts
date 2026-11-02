import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString } from 'class-validator';

export class UpdateApplicationScopesDto {
  @ApiProperty({
    example: ['siskeudes:wilayah:read', 'siskeudes:apbdes:read'],
    description: 'Daftar kode scope / izin akses API yang diberikan kepada aplikasi',
  })
  @IsArray({ message: 'Scopes harus berupa array string' })
  @IsNotEmpty({ message: 'Scopes tidak boleh kosong' })
  @IsString({ each: true, message: 'Setiap elemen scope harus berupa string' })
  scopes!: string[];
}

