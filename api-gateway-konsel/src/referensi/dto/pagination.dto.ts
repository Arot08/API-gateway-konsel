import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class SiskeudesPaginationQueryDto {
  @ApiPropertyOptional({
    description:
      'Jumlah baris data awal yang dilewati (contoh: offset=0 untuk data awal, offset=20 untuk baris berikutnya)',
    example: 0,
    default: 0,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @ApiPropertyOptional({
    description:
      'Jumlah maksimal baris data yang ditarik. Jika tidak diisi atau diset 0, API mengembalikan seluruh data (unlimited/full dataset)',
    example: 0,
    default: 0,
    type: Number,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  limit?: number;
}

export interface PaginatedResult<T> {
  total: number;
  offset: number;
  limit: number;
  data: T[];
}

export function applyPagination<T>(
  items: T[],
  query?: {
    offset?: number | string;
    limit?: number | string;
  },
): PaginatedResult<T> {
  const total = items.length;
  const rawOffset = query?.offset;
  const offset = Math.max(0, parseInt(String(rawOffset ?? 0), 10) || 0);

  const rawLimit = query?.limit;
  const limit = Math.max(0, parseInt(String(rawLimit ?? 0), 10) || 0);

  // Jika limit = 0 atau tidak diisi, ambil seluruh data mulai dari indeks offset
  const data = limit > 0 ? items.slice(offset, offset + limit) : items.slice(offset);

  return {
    total,
    offset,
    limit,
    data,
  };
}
