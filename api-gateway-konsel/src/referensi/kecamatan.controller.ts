import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RequireScopes } from '../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { ScopesGuard } from '../common/guards/scopes.guard.js';
import {
  KecamatanDetailResponseDto,
  KecamatanListResponseDto,
  KecamatanQueryDto,
} from './dto/kecamatan.dto.js';
import { applyPagination } from './dto/pagination.dto.js';
import { ReferensiService } from './referensi.service.js';

@ApiTags('Master Wilayah (Kecamatan & Desa)')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, ScopesGuard)
@Controller('siskeudes/api/v1/kecamatan')
export class KecamatanController {
  constructor(private readonly referensiService: ReferensiService) {}

  /**
   * Endpoint GET: Mengambil daftar seluruh master kecamatan di Konawe Selatan
   */
  @Get()
  @RequireScopes('siskeudes:kecamatan:read', 'siskeudes:wilayah:read')
  @ApiExtension('x-scopes', ['siskeudes:kecamatan:read'])
  @ApiOperation({
    summary: 'Mendapatkan daftar seluruh Kecamatan di Kabupaten Konawe Selatan',
    description:
      'Mengambil daftar 25 kecamatan beserta kalkulasi jumlah desa di masing-masing kecamatan dari tabel Ref_Kecamatan dan Ref_Desa. Mendukung pagination dengan parameter offset dan limit (limit=0 untuk full dataset).',
  })
  @ApiResponse({
    status: 200,
    description: 'Daftar master kecamatan berhasil diambil',
    type: KecamatanListResponseDto,
  })
  async getAllKecamatan(@Query() query: KecamatanQueryDto) {
    try {
      const allKecamatan = await this.referensiService.getKecamatan(query.search);
      const paginated = applyPagination(allKecamatan, query);

      return {
        statusCode: HttpStatus.OK,
        message: 'Data master kecamatan berhasil diambil',
        total: paginated.total,
        offset: paginated.offset,
        limit: paginated.limit,
        data: paginated.data,
      };
    } catch (error) {
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil data master kecamatan dari SQL Server',
          ...(process.env.NODE_ENV !== 'production'
            ? { error: error instanceof Error ? error.message : String(error) }
            : {}),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Endpoint GET: Mengambil detail satu kecamatan beserta daftar desa di dalamnya
   */
  @Get(':kdKec')
  @RequireScopes('siskeudes:kecamatan-detail:read', 'siskeudes:wilayah:read')
  @ApiExtension('x-scopes', ['siskeudes:kecamatan-detail:read'])
  @ApiOperation({
    summary: 'Mendapatkan detail Kecamatan dan daftar desa di dalamnya',
    description:
      'Mengambil data satu kecamatan berdasarkan kode kecamatan (contoh: 01) beserta daftar seluruh desa di kecamatan tersebut.',
  })
  @ApiParam({
    name: 'kdKec',
    description: 'Kode Kecamatan (2 digit)',
    example: '01',
  })
  @ApiResponse({
    status: 200,
    description: 'Detail kecamatan dan daftar desa berhasil diambil',
    type: KecamatanDetailResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Kecamatan dengan kode tersebut tidak ditemukan',
  })
  async getKecamatanById(@Param('kdKec') kdKec: string) {
    try {
      const result = await this.referensiService.getKecamatanByKode(kdKec);
      if (!result) {
        throw new HttpException(
          {
            statusCode: HttpStatus.NOT_FOUND,
            message: `Kecamatan dengan kode '${kdKec}' tidak ditemukan`,
          },
          HttpStatus.NOT_FOUND,
        );
      }

      return {
        statusCode: HttpStatus.OK,
        message: 'Detail kecamatan berhasil diambil',
        data: {
          kdKec: result.kecamatan.kdKec,
          namaKecamatan: result.kecamatan.namaKecamatan,
          jumlahDesa: result.kecamatan.jumlahDesa,
          daftarDesa: result.daftarDesa,
        },
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil detail kecamatan dari SQL Server',
          ...(process.env.NODE_ENV !== 'production'
            ? { error: error instanceof Error ? error.message : String(error) }
            : {}),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
