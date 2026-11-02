import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';

export class AddVillageAccessDto {
  @ApiProperty({
    example: ['01.2003', '01.2004'],
    description:
      'Daftar kode desa yang ingin diotorisasi untuk aplikasi ini (format dengan/tanpa titik akan dinormalisasi)',
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Daftar kode desa tidak boleh kosong' })
  @IsString({ each: true })
  villageCodes!: string[];
}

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

