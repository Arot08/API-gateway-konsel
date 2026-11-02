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

