import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  ORGANIZATION_TYPES,
  type OrganizationType,
} from './create-organization.dto.js';

export class UpdateOrganizationDto {
  @ApiPropertyOptional({ example: 'DPMD', description: 'Kode unik organisasi' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({
    example: 'Dinas Pemberdayaan Masyarakat dan Desa',
    description: 'Nama lengkap organisasi',
  })
  @IsOptional()
  @IsString()
  @MaxLength(190)
  name?: string;

  @ApiPropertyOptional({
    example: 'OPD',
    enum: ORGANIZATION_TYPES,
    description: 'Kategori jenis organisasi',
  })
  @IsOptional()
  @IsIn(ORGANIZATION_TYPES, {
    message: `Jenis organisasi harus salah satu dari: ${ORGANIZATION_TYPES.join(', ')}`,
  })
  type?: OrganizationType;

  @ApiPropertyOptional({ description: 'Keterangan tambahan organisasi' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: true, description: 'Status aktif organisasi' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
