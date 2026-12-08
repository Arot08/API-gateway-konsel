import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireScopes } from '../common/decorators/require-permissions.decorator.js';
import { RequireVillageAccess } from '../common/decorators/require-village.decorator.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { ScopesGuard } from '../common/guards/scopes.guard.js';
import { VillageAccessGuard } from '../common/guards/village-access.guard.js';
import { AnggaranService } from './anggaran.service.js';
import {
  PaguApbdesQueryDto,
  PaguApbdesResponseDto,
} from './dto/pagu-apbdes.dto.js';
import {
  KegiatanApbdesQueryDto,
  KegiatanApbdesResponseDto,
} from './dto/kegiatan-apbdes.dto.js';

@ApiTags('Pagu & Anggaran APBDes')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, ScopesGuard, VillageAccessGuard)
@RequireVillageAccess({ queryName: 'kd_desa' })
@Controller('siskeudes/api/v1/anggaran')
export class AnggaranController {
  private readonly logger = new Logger(AnggaranController.name);

  constructor(private readonly anggaranService: AnggaranService) {}

  /**
   * Endpoint GET: Mengambil data pagu & realisasi anggaran APBDes agregasi
   * Mendukung level Kabupaten, Kecamatan, maupun Desa.
   * Mendukung klasifikasi Akun 4 (Pendapatan), Akun 5 (Belanja Bidang 1-5),
   * dan filter Sumber Dana (default: DDS / Dana Desa APBN).
   * Menampilkan perbandingan Pagu, Realisasi, Persentase, dan Sisa Anggaran per wilayah & sumber dana.
   */
  @Get('pagu')
  @RequireScopes('siskeudes:anggaran:read')
  @ApiExtension('x-scopes', ['siskeudes:anggaran:read'])
  @ApiOperation({
    summary: 'Mendapatkan data Pagu & Realisasi Agregasi APBDes SISKEUDES',
    description:
      'Menarik data evaluasi APBDes komprehensif (Pagu, Realisasi Kas/SPP Cair/TBP, Persentase Penyerapan, dan Sisa Anggaran) secara fleksibel pada tingkat Kabupaten, Kecamatan, maupun Desa. Memfasilitasi filter pos Akun 4 (Pendapatan), Akun 5 (Belanja Bidang 1 s/d 5), dan klasifikasi Sumber Dana (DDS/Dana Desa, ADD, PAD, PBH, PBK, atau ALL). Dilengkapi rincian per bidang, rincian per sumber dana, ringkasan agregat, dan pagination offset/limit.',
  })
  @ApiResponse({
    status: 200,
    description: 'Data pagu & realisasi agregasi APBDes berhasil diambil',
    type: PaguApbdesResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Tidak terotentikasi (Token JWT tidak valid atau kedaluwarsa)',
  })
  @ApiResponse({
    status: 403,
    description:
      'Aplikasi tidak memiliki scope siskeudes:anggaran:read atau wewenang desa dibatasi',
  })
  async getPaguAgregasi(
    @Query() query: PaguApbdesQueryDto,
    @Req() req: Request & { allowedVillages?: string[] },
  ) {
    try {
      return await this.anggaranService.getPaguAgregasi(
        query,
        req.allowedVillages,
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      this.logger.error(
        `Gagal mengambil data pagu agregasi APBDes: ${error instanceof Error ? error.message : error}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil data pagu anggaran APBDes dari database SQL Server',
          ...(process.env.NODE_ENV !== 'production'
            ? { error: error instanceof Error ? error.message : String(error) }
            : {}),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Endpoint GET: Mengambil daftar rincian kegiatan APBDes
   * Menampilkan nama kegiatan, lokasi, target keluaran, sumber dana,
   * pagu anggaran, realisasi belanja (SPP Cair), persentase serapan, dan sisa anggaran.
   */
  @Get('kegiatan')
  @RequireScopes('siskeudes:anggaran:read')
  @ApiExtension('x-scopes', ['siskeudes:anggaran:read'])
  @ApiOperation({
    summary: 'Mendapatkan Daftar Rincian Kegiatan APBDes SISKEUDES',
    description:
      'Menarik daftar rincian kegiatan APBDes (Belanja Akun 5) lengkap dengan nama kegiatan, lokasi, target keluaran, sumber dana, pagu anggaran, realisasi belanja (SPP Cair), persentase serapan, dan sisa anggaran. Mendukung filter kd_desa, kd_kec, kd_bidang (01 s/d 05), sumber_dana, kata kunci pencarian (search), serta pagination offset/limit.',
  })
  @ApiResponse({
    status: 200,
    description: 'Daftar rincian kegiatan APBDes berhasil diambil',
    type: KegiatanApbdesResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Tidak terotentikasi (Token JWT tidak valid atau kedaluwarsa)',
  })
  @ApiResponse({
    status: 403,
    description:
      'Aplikasi tidak memiliki scope siskeudes:anggaran:read atau wewenang desa dibatasi',
  })
  async getDaftarKegiatan(
    @Query() query: KegiatanApbdesQueryDto,
    @Req() req: Request & { allowedVillages?: string[] },
  ) {
    try {
      return await this.anggaranService.getDaftarKegiatan(
        query,
        req.allowedVillages,
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      this.logger.error(
        `Gagal mengambil daftar kegiatan APBDes: ${error instanceof Error ? error.message : error}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil daftar kegiatan APBDes dari database SQL Server',
          ...(process.env.NODE_ENV !== 'production'
            ? { error: error instanceof Error ? error.message : String(error) }
            : {}),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}

