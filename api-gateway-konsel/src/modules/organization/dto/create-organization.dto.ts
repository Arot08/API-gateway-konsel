import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const ORGANIZATION_TYPES = [
  'OPD',
  'KECAMATAN',
  'DESA',
  'EKSTERNAL',
] as const;

export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

export class CreateOrganizationDto {
  @ApiProperty({
    example: 'DPMD',
    description: 'Kode unik organisasi / OPD (otomatis huruf kapital)',
  })
  @IsNotEmpty({ message: 'Kode organisasi tidak boleh kosong' })
  @IsString()
  @MaxLength(50)
  code!: string;

  @ApiProperty({
    example: 'Dinas Pemberdayaan Masyarakat dan Desa',
    description: 'Nama lengkap organisasi / instansi',
  })
  @IsNotEmpty({ message: 'Nama organisasi tidak boleh kosong' })
  @IsString()
  @MaxLength(190)
  name!: string;

  @ApiPropertyOptional({
    example: 'OPD',
    enum: ORGANIZATION_TYPES,
    default: 'OPD',
    description: 'Kategori jenis organisasi',
  })
  @IsOptional()
  @IsIn(ORGANIZATION_TYPES, {
    message: `Jenis organisasi harus salah satu dari: ${ORGANIZATION_TYPES.join(', ')}`,
  })
  type?: OrganizationType;

  @ApiPropertyOptional({
    example: 'Perangkat daerah pembina pemerintahan desa Kabupaten Konawe Selatan',
    description: 'Keterangan tambahan organisasi',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Status aktif organisasi',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
