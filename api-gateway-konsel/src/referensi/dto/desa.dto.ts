import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { SiskeudesPaginationQueryDto } from './pagination.dto.js';

export class DesaProfilDto {
  @ApiPropertyOptional({ example: 'D. Iskandar', description: 'Nama Kepala Desa' })
  nmKades?: string | null;

  @ApiPropertyOptional({ example: 'Uman Rukmanudin', description: 'Nama Sekretaris Desa' })
  nmSekdes?: string | null;

  @ApiPropertyOptional({ example: 'Kaur Keuangan', description: 'Nama Kaur Keuangan' })
  nmKaurKeu?: string | null;

  @ApiPropertyOptional({ example: 'Bendahara Desa', description: 'Nama Bendahara Desa' })
  nmBendahara?: string | null;

  @ApiPropertyOptional({ example: 'MAJU', description: 'Status IDM (Indeks Desa Membangun)' })
  statusIdm?: string | null;

  @ApiPropertyOptional({ example: '00.070.842.0-811.000', description: 'Nomor Pokok Wajib Pajak (NPWP) Desa' })
  npwp?: string | null;

  @ApiPropertyOptional({ example: 'Jl. Poros Desa', description: 'Alamat kantor desa' })
  alamat?: string | null;

  @ApiPropertyOptional({ example: 'Lapoa', description: 'Ibukota desa' })
  ibukota?: string | null;

  @ApiPropertyOptional({ example: '01/PERDES/2025', description: 'Nomor Peraturan Desa' })
  noPerdes?: string | null;
}

export class DesaItemDto {
  @ApiProperty({ example: '01.2003.', description: 'Kode unik desa berakhiran titik' })
  kdDesa!: string;

  @ApiProperty({ example: 'PEMERINTAH DESA LAPOA', description: 'Nama resmi desa' })
  namaDesa!: string;

  @ApiProperty({ example: '01', description: 'Kode Kecamatan' })
  kdKec!: string;

  @ApiProperty({ example: 'KECAMATAN TINANGGEA', description: 'Nama Kecamatan' })
  namaKecamatan!: string;

  @ApiPropertyOptional({ type: DesaProfilDto, description: 'Data profil pemerintahan desa' })
  profil?: DesaProfilDto;
}

export class DesaFilterQueryDto extends SiskeudesPaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter berdasarkan kode kecamatan (2 digit)',
    example: '01',
  })
  @IsOptional()
  @IsString()
  kd_kec?: string;

  @ApiPropertyOptional({
    description: 'Pencarian berdasarkan nama desa atau kecamatan',
    example: 'lapoa',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Sertakan detail profil aparatur desa (Kepala Desa, Sekdes, IDM, NPWP)',
    example: false,
    default: false,
  })
  @IsOptional()
  include_profil?: boolean | string;
}

export class DesaListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: 'Data master desa berhasil diambil' })
  message!: string;

  @ApiProperty({ example: 336, description: 'Total desa ditemukan' })
  total!: number;

  @ApiProperty({ example: 0, description: 'Jumlah baris data awal yang dilewati' })
  offset!: number;

  @ApiProperty({ example: 0, description: 'Jumlah maksimal data ditarik (0 = seluruh data)' })
  limit!: number;

  @ApiPropertyOptional({ description: 'Filter yang diterapkan' })
  filter?: Record<string, any>;

  @ApiProperty({ type: [DesaItemDto] })
  data!: DesaItemDto[];
}

export class DesaDetailResponseDto {
  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: 'Data detail desa berhasil diambil' })
  message!: string;

  @ApiProperty({ type: DesaItemDto })
  data!: DesaItemDto;
}
