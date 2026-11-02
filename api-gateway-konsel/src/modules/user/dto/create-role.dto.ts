import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({
    example: 'OPERATOR_DESA',
    description: 'Nama unik peran dalam format UPPER_CASE',
  })
  @IsNotEmpty({ message: 'Nama peran tidak boleh kosong' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    example: 'Peran khusus untuk operator desa menginput data APBDes',
    description: 'Deskripsi tugas dan tanggung jawab peran',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: ['menu:dashboard', 'menu:siskeudes'],
    description: 'Daftar kode permission (termasuk menu izin client) yang diberikan kepada peran ini',
  })
  @IsOptional()
  @IsArray()
  permissionCodes?: string[];
}

