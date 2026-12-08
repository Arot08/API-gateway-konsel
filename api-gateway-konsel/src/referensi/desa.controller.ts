import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiExcludeController,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireScopes } from '../common/decorators/require-permissions.decorator.js';
import { RequireVillageAccess } from '../common/decorators/require-village.decorator.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { ScopesGuard } from '../common/guards/scopes.guard.js';
import { VillageAccessGuard } from '../common/guards/village-access.guard.js';
import { normalizeVillageCode } from '../common/utils/village.util.js';
import {
  DesaDetailResponseDto,
  DesaFilterQueryDto,
  DesaListResponseDto,
} from './dto/desa.dto.js';
import { applyPagination } from './dto/pagination.dto.js';
import { ReferensiService } from './referensi.service.js';

@ApiTags('Master Wilayah (Kecamatan & Desa)')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, ScopesGuard, VillageAccessGuard)
@Controller('siskeudes/api/v1/desa')
export class DesaController {
  private readonly logger = new Logger(DesaController.name);

  constructor(private readonly referensiService: ReferensiService) { }

  /**
   * Endpoint GET: Mengambil daftar seluruh desa di Konawe Selatan
   * Dapat difilter berdasarkan kode kecamatan, kata kunci pencarian, dan opsi include profil.
   * Jika dipanggil oleh aplikasi eksternal, otomatis dibatasi ke daftar desa yang diotorisasi.
   */
  @Get()
  @RequireVillageAccess({ queryName: 'kd_desa' })
  @RequireScopes('siskeudes:desa:read', 'siskeudes:wilayah:read')
  @ApiExtension('x-scopes', ['siskeudes:desa:read'])
  @ApiOperation({
    summary: 'Mendapatkan daftar desa dengan filter pencarian dan pembatasan wewenang',
    description:
      'Mengambil daftar desa dari tabel Ref_Desa. Jika dipanggil oleh aplikasi desa eksternal, output otomatis dibatasi ke desa yang berwenang. Mendukung pagination dengan parameter offset dan limit (limit=0 untuk full dataset).',
  })
  @ApiResponse({
    status: 200,
    description: 'Daftar master desa berhasil diambil',
    type: DesaListResponseDto,
  })
  async getAllDesa(
    @Query() filter: DesaFilterQueryDto,
    @Req() req: Request & { allowedVillages?: string[] },
  ) {
    try {
      let data = await this.referensiService.getDesa(filter);

      // Pembatasan kode desa untuk aplikasi eksternal
      if (req.allowedVillages && !req.allowedVillages.includes('*')) {
        const allowedSet = new Set(req.allowedVillages.map(normalizeVillageCode));
        data = data.filter((d) => allowedSet.has(normalizeVillageCode(d.kdDesa)));
      }

      // Terapkan pagination setelah filtering wewenang
      const paginated = applyPagination(data, filter);

      return {
        statusCode: HttpStatus.OK,
        message: 'Data master desa berhasil diambil',
        total: paginated.total,
        offset: paginated.offset,
        limit: paginated.limit,
        filter: {
          kd_kec: filter.kd_kec || null,
          search: filter.search || null,
          include_profil:
            filter.include_profil === true ||
            String(filter.include_profil) === 'true',
        },
        data: paginated.data,
      };
    } catch (error) {
      this.logger.error(
        `Gagal mengambil data master desa dari SQL Server: ${error instanceof Error ? error.message : error}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil data master desa dari SQL Server',
          ...(process.env.NODE_ENV !== 'production'
            ? { error: error instanceof Error ? error.message : String(error) }
            : {}),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Endpoint GET: Mengambil detail satu desa beserta profil aparatur pemerintahannya
   * Dilindungi oleh VillageAccessGuard: Hanya desa yang diotorisasi yang boleh diakses!
   */
  @Get(':kdDesa')
  @RequireVillageAccess({ paramName: 'kdDesa' })
  @RequireScopes('siskeudes:desa-detail:read', 'siskeudes:wilayah:read')
  @ApiExtension('x-scopes', ['siskeudes:desa-detail:read'])
  @ApiOperation({
    summary: 'Mendapatkan detail satu desa beserta profil pemerintahannya (Terproteksi Wewenang Desa)',
    description:
      'Mengambil data lengkap satu desa berdasarkan kode desa (contoh: 01.2003 atau 01.2003.). Aplikasi eksternal divalidasi agar tidak dapat mengakses desa lain.',
  })
  @ApiParam({
    name: 'kdDesa',
    description: 'Kode Desa (contoh: 01.2003 atau 01.2003.)',
    example: '01.2003',
  })
  @ApiResponse({
    status: 200,
    description: 'Detail desa berhasil diambil',
    type: DesaDetailResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Aplikasi Anda tidak berwenang mengakses data desa ini',
  })
  @ApiResponse({
    status: 404,
    description: 'Desa dengan kode tersebut tidak ditemukan',
  })
  async getDesaById(@Param('kdDesa') kdDesa: string) {
    try {
      const data = await this.referensiService.getDesaByKode(kdDesa);
      if (!data) {
        throw new HttpException(
          {
            statusCode: HttpStatus.NOT_FOUND,
            message: `Desa dengan kode '${kdDesa}' tidak ditemukan`,
          },
          HttpStatus.NOT_FOUND,
        );
      }

      return {
        statusCode: HttpStatus.OK,
        message: 'Detail data desa berhasil diambil',
        data,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil detail desa dari SQL Server',
          ...(process.env.NODE_ENV !== 'production'
            ? { error: error instanceof Error ? error.message : String(error) }
            : {}),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
