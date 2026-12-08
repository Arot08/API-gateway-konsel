import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateApplicationDto {
  @ApiPropertyOptional({
    example: 'Aplikasi Desa Lapoa',
    description: 'Nama aplikasi pihak ketiga / OPD',
  })
  @IsOptional()
  @IsString()
  appName?: string;

  @ApiPropertyOptional({
    example: 'Dinas Pemberdayaan Masyarakat dan Desa',
    description: 'Nama instansi / organisasi (otomatis disinkronkan bila organizationId diisi)',
  })
  @IsOptional()
  @IsString()
  organization?: string;

  @ApiPropertyOptional({
    example: 'uuid-organisasi',
    description: 'ID Master Organisasi pemilik aplikasi (null untuk mengosongkan)',
  })
  @IsOptional()
  @IsString()
  organizationId?: string | null;

  @ApiPropertyOptional({
    example: 60,
    description: 'Batas kuota request per menit',
  })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(1000)
  rateLimitPerMinute?: number;
}
