import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { SiskeudesPaginationQueryDto } from './pagination.dto.js';

export class KecamatanItemDto {
  @ApiProperty({ example: '01', description: 'Kode Kecamatan (2 digit)' })
  kdKec!: string;

  @ApiProperty({
    example: 'KECAMATAN TINANGGEA',
    description: 'Nama Kecamatan',
  })
  namaKecamatan!: string;

  @ApiProperty({
    example: 22,
    description: 'Jumlah desa di dalam kecamatan',
  })
  jumlahDesa!: number;
}

export class KecamatanListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: 'Data master kecamatan berhasil diambil' })
  message!: string;

  @ApiProperty({ example: 25, description: 'Total kecamatan ditemukan' })
  total!: number;

  @ApiProperty({ example: 0, description: 'Jumlah baris data awal yang dilewati' })
  offset!: number;

  @ApiProperty({ example: 0, description: 'Jumlah maksimal data ditarik (0 = seluruh data)' })
  limit!: number;

  @ApiProperty({ type: [KecamatanItemDto] })
  data!: KecamatanItemDto[];
}

export class KecamatanDetailResponseDto {
  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: 'Data detail kecamatan berhasil diambil' })
  message!: string;

  @ApiProperty({ type: KecamatanItemDto })
  data!: KecamatanItemDto & {
    daftarDesa?: Array<{
      kdDesa: string;
      namaDesa: string;
    }>;
  };
}

export class KecamatanQueryDto extends SiskeudesPaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Pencarian berdasarkan nama kecamatan',
    example: 'tinanggea',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
