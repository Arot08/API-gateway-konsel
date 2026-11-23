import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { SiskeudesPaginationQueryDto } from '../../referensi/dto/pagination.dto.js';

export class KegiatanApbdesQueryDto extends SiskeudesPaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Tahun Anggaran APBDes (contoh: 2025)',
    example: '2025',
    default: '2025',
  })
  @IsOptional()
  @IsString()
  tahun?: string;

  @ApiPropertyOptional({
    description: 'Filter khusus Kode Desa (misal: 01.2003 atau 01.2003.)',
    example: '01.2003',
  })
  @IsOptional()
  @IsString()
  kd_desa?: string;

  @ApiPropertyOptional({
    description: 'Filter khusus Kode Kecamatan (2 digit, misal: 01)',
    example: '01',
  })
  @IsOptional()
  @IsString()
  kd_kec?: string;

  @ApiPropertyOptional({
    description:
      'Filter kode bidang (01=Pemerintahan, 02=Pembangunan, 03=Pembinaan, 04=Pemberdayaan, 05=Darurat/Bencana)',
    example: '02',
  })
  @IsOptional()
  @IsString()
  kd_bidang?: string;

  @ApiPropertyOptional({
    description:
      'Filter sumber dana (DDS, ADD, PAD, PBH, PBK, DLL, atau ALL)',
    example: 'DDS',
    default: 'ALL',
  })
  @IsOptional()
  @IsString()
  sumber_dana?: string;

  @ApiPropertyOptional({
    description: 'Pencarian kata kunci nama kegiatan atau lokasi',
    example: 'Jalan',
  })
  @IsOptional()
  @IsString()
  search?: string;
}

export class KegiatanApbdesItemDto {
  @ApiProperty({ example: '01.2003.', description: 'Kode Desa' })
  kdDesa!: string;

  @ApiProperty({ example: 'PEMERINTAH DESA LAPOA', description: 'Nama Desa' })
  namaDesa!: string;

  @ApiProperty({ example: '01', description: 'Kode Kecamatan' })
  kdKec!: string;

  @ApiProperty({ example: 'KECAMATAN TINANGGEA', description: 'Nama Kecamatan' })
  namaKecamatan!: string;

  @ApiProperty({ example: '02', description: 'Kode Bidang (01-05)' })
  kdBidang!: string;

  @ApiProperty({
    example: 'Pelaksanaan Pembangunan Desa',
    description: 'Nama Resmi Bidang Belanja',
  })
  namaBidang!: string;

  @ApiProperty({
    example: '01.2003.02.03.01.',
    description: 'Kode Kegiatan lengkap SISKEUDES',
  })
  kdKeg!: string;

  @ApiProperty({
    example: 'Pembangunan/Peningkatan/Pengerasan Jalan Desa',
    description: 'Nama Kegiatan',
  })
  namaKegiatan!: string;

  @ApiProperty({ example: 'DDS', description: 'Sumber Dana' })
  sumberDana!: string;

  @ApiPropertyOptional({ example: '500 Meter', description: 'Target keluaran/output' })
  keluaran?: string;

  @ApiPropertyOptional({ example: 'Meter', description: 'Satuan output' })
  satuan?: string;

  @ApiPropertyOptional({ example: 'Dusun I', description: 'Lokasi pelaksanaan kegiatan' })
  lokasi?: string;

  @ApiProperty({ example: 120000000, description: 'Pagu Anggaran Belanja Kegiatan' })
  paguAnggaran!: number;

  @ApiProperty({ example: 120000000, description: 'Realisasi Belanja yang telah dicairkan (SPP Cair)' })
  realisasiBelanja!: number;

  @ApiProperty({ example: 100, description: 'Persentase Realisasi Belanja (%)' })
  persenRealisasi!: number;

  @ApiProperty({ example: 0, description: 'Sisa Pagu Belanja (Pagu - Realisasi)' })
  sisaAnggaran!: number;
}

export class KegiatanRingkasanDto {
  @ApiProperty({ example: 45, description: 'Total kegiatan ditemukan' })
  totalKegiatan!: number;

  @ApiProperty({ example: 626916000, description: 'Total Pagu Belanja' })
  totalPagu!: number;

  @ApiProperty({ example: 626916000, description: 'Total Realisasi Belanja' })
  totalRealisasi!: number;

  @ApiProperty({ example: 100, description: 'Persentase Realisasi Agregat (%)' })
  persenRealisasi!: number;

  @ApiProperty({ example: 0, description: 'Sisa Pagu Belanja Agregat' })
  sisaAnggaran!: number;
}

export class KegiatanApbdesResponseDto {
  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: 'Daftar rincian kegiatan APBDes berhasil diambil' })
  message!: string;

  @ApiProperty({ example: '2025' })
  tahun!: string;

  @ApiProperty({ type: KegiatanRingkasanDto })
  ringkasan!: KegiatanRingkasanDto;

  @ApiProperty({ example: 45, description: 'Total data kegiatan ditemukan' })
  total!: number;

  @ApiProperty({ example: 0, description: 'Jumlah baris awal yang dilewati' })
  offset!: number;

  @ApiProperty({ example: 0, description: 'Batas maksimal baris data (0 = seluruh data)' })
  limit!: number;

  @ApiProperty({ type: [KegiatanApbdesItemDto] })
  data!: KegiatanApbdesItemDto[];
}
