import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { SiskeudesPaginationQueryDto } from '../../referensi/dto/pagination.dto.js';
import { KegiatanApbdesItemDto } from './kegiatan-apbdes.dto.js';

export enum TingkatWilayahEnum {
  KABUPATEN = 'kabupaten',
  KECAMATAN = 'kecamatan',
  DESA = 'desa',
}

export enum AkunAnggaranEnum {
  ALL = 'ALL',
  PENDAPATAN = '4',
  BELANJA = '5',
}

export class PaguApbdesQueryDto extends SiskeudesPaginationQueryDto {
  @ApiPropertyOptional({
    description:
      'Tingkat agregasi wilayah data APBDes: kabupaten (rekap total se-Konsel), kecamatan (rekap per kecamatan), desa (rincian per desa)',
    enum: TingkatWilayahEnum,
    example: TingkatWilayahEnum.KECAMATAN,
    default: TingkatWilayahEnum.KABUPATEN,
  })
  @IsOptional()
  @IsEnum(TingkatWilayahEnum)
  level?: TingkatWilayahEnum;

  @ApiPropertyOptional({
    description:
      'Filter sumber dana SISKEUDES. Gunakan DDS atau DD untuk Dana Desa (APBN), ADD untuk Alokasi Dana Desa, PAD, PBH, PBK, DLL, atau ALL untuk seluruh sumber dana.',
    example: 'DDS',
    default: 'DDS',
  })
  @IsOptional()
  @IsString()
  sumber_dana?: string;

  @ApiPropertyOptional({
    description:
      'Klasifikasi akun anggaran: 4 = Pendapatan, 5 = Belanja (Bidang 1-5), ALL = Keduanya',
    enum: AkunAnggaranEnum,
    example: AkunAnggaranEnum.ALL,
    default: AkunAnggaranEnum.ALL,
  })
  @IsOptional()
  @IsString()
  akun?: string;

  @ApiPropertyOptional({
    description: 'Tahun Anggaran APBDes (contoh: 2025)',
    example: '2025',
    default: '2025',
  })
  @IsOptional()
  @IsString()
  tahun?: string;

  @ApiPropertyOptional({
    description: 'Filter khusus berdasarkan Kode Kecamatan (2 digit, misal: 01)',
    example: '01',
  })
  @IsOptional()
  @IsString()
  kd_kec?: string;

  @ApiPropertyOptional({
    description:
      'Filter khusus berdasarkan Kode Desa (misal: 01.2003 atau 01.2003.)',
    example: '01.2003',
  })
  @IsOptional()
  @IsString()
  kd_desa?: string;

  @ApiPropertyOptional({
    description:
      'Sertakan rincian daftar kegiatan APBDes pada level desa (default: false)',
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true || value === '1' || value === 1)
  @IsBoolean()
  include_kegiatan?: boolean;
}

export class PaguBidangBelanjaDto {
  @ApiProperty({
    example: 9828535147,
    description: 'Bidang 1: Penyelenggaraan Pemerintahan Desa',
  })
  bidang1_pemerintahan!: number;

  @ApiProperty({
    example: 131865928804,
    description: 'Bidang 2: Pelaksanaan Pembangunan Desa',
  })
  bidang2_pembangunan!: number;

  @ApiProperty({
    example: 3730968260,
    description: 'Bidang 3: Pembinaan Kemasyarakatan',
  })
  bidang3_pembinaan!: number;

  @ApiProperty({
    example: 55238267178,
    description: 'Bidang 4: Pemberdayaan Masyarakat',
  })
  bidang4_pemberdayaan!: number;

  @ApiProperty({
    example: 22120088500,
    description:
      'Bidang 5: Penanggulangan Bencana, Keadaan Darurat dan Mendesak Desa',
  })
  bidang5_penanggulanganBencana!: number;
}

export class PaguSumberDanaItemDto {
  @ApiProperty({ example: 'DDS', description: 'Kode sumber dana SISKEUDES' })
  kode!: string;

  @ApiProperty({
    example: 'Dana Desa (Dropping APBN)',
    description: 'Nama resmi sumber dana',
  })
  nama!: string;

  @ApiProperty({
    example: 235081695825,
    description: 'Total Pagu Pendapatan (Akun 4) dari sumber dana ini',
  })
  paguPendapatan!: number;

  @ApiProperty({
    example: 215430000000,
    description: 'Total Realisasi Pendapatan yang telah diterima kas desa',
  })
  realisasiPendapatan!: number;

  @ApiProperty({
    example: 91.64,
    description: 'Persentase realisasi pendapatan (%)',
  })
  persenPendapatan!: number;

  @ApiProperty({
    example: 222783787889,
    description: 'Total Pagu Belanja (Akun 5) dari sumber dana ini',
  })
  paguBelanja!: number;

  @ApiProperty({
    example: 198540000000,
    description: 'Total Realisasi Belanja yang telah dicairkan (SPP Cair)',
  })
  realisasiBelanja!: number;

  @ApiProperty({
    example: 89.12,
    description: 'Persentase realisasi belanja (%)',
  })
  persenBelanja!: number;

  @ApiProperty({
    example: 24243787889,
    description: 'Sisa Anggaran Belanja (Pagu Belanja - Realisasi Belanja)',
  })
  sisaAnggaran!: number;

  @ApiProperty({
    example: 12297907936,
    description: 'Surplus / Defisit Pagu (Pagu Pendapatan - Pagu Belanja)',
  })
  surplusDefisit!: number;

  @ApiProperty({
    example: 16890000000,
    description: 'Surplus / Defisit Realisasi (Realisasi Pendapatan - Realisasi Belanja)',
  })
  surplusDefisitRealisasi!: number;

  // Kompatibilitas mundur
  @ApiProperty({
    example: 235081695825,
    description: 'Alias kompatibilitas untuk paguPendapatan',
  })
  totalPendapatan!: number;

  @ApiProperty({
    example: 222783787889,
    description: 'Alias kompatibilitas untuk paguBelanja',
  })
  totalBelanja!: number;
}

export class PaguRingkasanDto {
  @ApiProperty({
    example: 235081695825,
    description: 'Total Pagu Pendapatan (Akun 4) sesuai filter',
  })
  paguPendapatan!: number;

  @ApiProperty({
    example: 215430000000,
    description: 'Total Realisasi Pendapatan sesuai filter',
  })
  realisasiPendapatan!: number;

  @ApiProperty({
    example: 91.64,
    description: 'Persentase Realisasi Pendapatan (%)',
  })
  persenPendapatan!: number;

  @ApiProperty({
    example: 222783787889,
    description: 'Total Pagu Belanja (Akun 5) sesuai filter',
  })
  paguBelanja!: number;

  @ApiProperty({
    example: 198540000000,
    description: 'Total Realisasi Belanja (SPP Cair) sesuai filter',
  })
  realisasiBelanja!: number;

  @ApiProperty({
    example: 89.12,
    description: 'Persentase Realisasi Belanja (%)',
  })
  persenBelanja!: number;

  @ApiProperty({
    example: 24243787889,
    description: 'Sisa Anggaran Belanja (Pagu Belanja - Realisasi Belanja)',
  })
  sisaAnggaran!: number;

  @ApiProperty({
    example: 12297907936,
    description: 'Surplus / Defisit Pagu (Pagu Pendapatan - Pagu Belanja)',
  })
  surplusDefisit!: number;

  @ApiProperty({
    example: 16890000000,
    description: 'Surplus / Defisit Realisasi (Realisasi Pendapatan - Realisasi Belanja)',
  })
  surplusDefisitRealisasi!: number;

  // Kompatibilitas mundur
  @ApiProperty({
    example: 235081695825,
    description: 'Alias kompatibilitas untuk paguPendapatan',
  })
  totalPendapatan!: number;

  @ApiProperty({
    example: 222783787889,
    description: 'Alias kompatibilitas untuk paguBelanja',
  })
  totalBelanja!: number;

  @ApiProperty({
    type: PaguBidangBelanjaDto,
    description: 'Rincian Pagu Belanja per Bidang (Bidang 1 sampai 5)',
  })
  belanjaPerBidang!: PaguBidangBelanjaDto;

  @ApiPropertyOptional({
    type: PaguBidangBelanjaDto,
    description: 'Rincian Realisasi Belanja per Bidang (Bidang 1 sampai 5)',
  })
  realisasiPerBidang?: PaguBidangBelanjaDto;

  @ApiPropertyOptional({
    type: [PaguSumberDanaItemDto],
    description:
      'Total rincian pagu & realisasi per masing-masing sumber dana (khususnya saat sumber_dana=ALL)',
  })
  sumberDana?: PaguSumberDanaItemDto[];
}

export class PaguWilayahItemDto {
  @ApiPropertyOptional({ example: '01', description: 'Kode Kecamatan' })
  kdKec?: string;

  @ApiPropertyOptional({
    example: 'KECAMATAN TINANGGEA',
    description: 'Nama Kecamatan',
  })
  namaKecamatan?: string;

  @ApiPropertyOptional({ example: '01.2003.', description: 'Kode Desa' })
  kdDesa?: string;

  @ApiPropertyOptional({
    example: 'PEMERINTAH DESA LAPOA',
    description: 'Nama Desa',
  })
  namaDesa?: string;

  @ApiPropertyOptional({
    example: 22,
    description: 'Jumlah desa di dalam kecamatan yang telah memposting APBDes',
  })
  jumlahDesa?: number;

  @ApiProperty({
    example: 15385313320,
    description: 'Total Pagu Pendapatan (Akun 4)',
  })
  paguPendapatan!: number;

  @ApiProperty({
    example: 14210000000,
    description: 'Total Realisasi Pendapatan',
  })
  realisasiPendapatan!: number;

  @ApiProperty({
    example: 92.36,
    description: 'Persentase Realisasi Pendapatan (%)',
  })
  persenPendapatan!: number;

  @ApiProperty({
    example: 14955554720,
    description: 'Total Pagu Belanja (Akun 5)',
  })
  paguBelanja!: number;

  @ApiProperty({
    example: 13100000000,
    description: 'Total Realisasi Belanja (SPP Cair)',
  })
  realisasiBelanja!: number;

  @ApiProperty({
    example: 87.59,
    description: 'Persentase Realisasi Belanja (%)',
  })
  persenBelanja!: number;

  @ApiProperty({
    example: 1855554720,
    description: 'Sisa Anggaran Belanja (Pagu - Realisasi)',
  })
  sisaAnggaran!: number;

  @ApiProperty({
    example: 429758600,
    description: 'Surplus / Defisit Pagu (Pagu Pendapatan - Pagu Belanja)',
  })
  surplusDefisit!: number;

  @ApiProperty({
    example: 1110000000,
    description: 'Surplus / Defisit Realisasi (Realisasi Pendapatan - Realisasi Belanja)',
  })
  surplusDefisitRealisasi!: number;

  // Kompatibilitas mundur
  @ApiProperty({
    example: 15385313320,
    description: 'Alias kompatibilitas untuk paguPendapatan',
  })
  totalPendapatan!: number;

  @ApiProperty({
    example: 14955554720,
    description: 'Alias kompatibilitas untuk paguBelanja',
  })
  totalBelanja!: number;

  @ApiPropertyOptional({
    type: PaguBidangBelanjaDto,
    description: 'Rincian Pagu Belanja per Bidang 1 - 5',
  })
  belanjaPerBidang?: PaguBidangBelanjaDto;

  @ApiPropertyOptional({
    type: PaguBidangBelanjaDto,
    description: 'Rincian Realisasi Belanja per Bidang 1 - 5',
  })
  realisasiPerBidang?: PaguBidangBelanjaDto;

  @ApiPropertyOptional({
    type: [PaguSumberDanaItemDto],
    description:
      'Rincian pagu & realisasi per masing-masing sumber dana di wilayah ini (saat sumber_dana=ALL)',
  })
  sumberDana?: PaguSumberDanaItemDto[];

  @ApiPropertyOptional({
    type: [KegiatanApbdesItemDto],
    description:
      'Rincian daftar kegiatan APBDes di desa ini (muncul jika query include_kegiatan=true)',
  })
  daftarKegiatan?: KegiatanApbdesItemDto[];
}

export class PaguApbdesResponseDto {
  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: 'Data pagu & realisasi APBDes berhasil diambil' })
  message!: string;

  @ApiProperty({ example: 'kecamatan', description: 'Tingkat wilayah data yang ditampilkan' })
  level!: string;

  @ApiProperty({ example: '2025', description: 'Tahun Anggaran' })
  tahun!: string;

  @ApiProperty({ example: 'DDS', description: 'Kode sumber dana yang difilter' })
  sumberDana!: string;

  @ApiProperty({
    type: PaguRingkasanDto,
    description: 'Ringkasan KPI agregat total untuk seluruh filter terpilih',
  })
  ringkasan!: PaguRingkasanDto;

  @ApiProperty({ example: 25, description: 'Total item data ditemukan' })
  total!: number;

  @ApiProperty({ example: 0, description: 'Jumlah baris data awal yang dilewati' })
  offset!: number;

  @ApiProperty({ example: 0, description: 'Batas maksimal baris data ditarik (0 = seluruh data)' })
  limit!: number;

  @ApiProperty({ type: [PaguWilayahItemDto] })
  data!: PaguWilayahItemDto[];
}
