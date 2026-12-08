import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateApplicationDto {
  @ApiProperty({
    example: 'Aplikasi Desa Lapoa',
    description: 'Nama aplikasi pihak ketiga / desa yang didaftarkan',
  })
  @IsNotEmpty({ message: 'Nama aplikasi tidak boleh kosong' })
  @IsString()
  appName!: string;

  @ApiPropertyOptional({
    example: 'Pemerintah Desa Lapoa / Kec. Tinanggea',
    description: 'Nama instansi, OPD, atau pemerintah desa pemilik aplikasi',
  })
  @IsOptional()
  @IsString()
  organization?: string;

  @ApiPropertyOptional({
    example: 'uuid-organisasi',
    description: 'ID Master Organisasi pemilik aplikasi (opsional)',
  })
  @IsOptional()
  @IsString()
  organizationId?: string;

  @ApiPropertyOptional({
    example: 60,
    default: 60,
    description: 'Batas kuota request per menit',
  })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(1000)
  rateLimitPerMinute?: number;

  @ApiPropertyOptional({
    example: ['01.2003'],
    description:
      'Daftar kode desa yang diberi wewenang (format bebas: "01.2003" atau "01.2003."). Tanda titik akan dinormalisasi otomatis.',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  villageCodes?: string[];

  @ApiPropertyOptional({
    example: ['siskeudes:wilayah:read'],
    description: 'Daftar kode izin / scopes yang diajukan untuk aplikasi ini',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];

  @ApiPropertyOptional({
    example: ['127.0.0.1'],
    description:
      'Daftar whitelist alamat IP / CIDR server aplikasi (kosongkan jika belum dibatasi)',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  whitelistedIps?: string[];
}

