import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RequireScopes } from '../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { ScopesGuard } from '../common/guards/scopes.guard.js';
import { ReferensiService } from './referensi.service.js';
import { RefKabKotaResponseDto } from './dto/ref-kab-kota.dto.js';

@ApiTags('Referensi Wilayah')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, ScopesGuard)
@RequireScopes('siskeudes:referensi:read')
@Controller('siskeudes/api/v1/ref-kab-kota')
export class ReferensiController {
  constructor(private readonly referensiService: ReferensiService) {}

  /**
   * Endpoint GET: Mengambil daftar referensi kabupaten/kota
   * URL: GET http://localhost:3000/siskeudes/api/v1/ref-kab-kota
   */
  @Get()
  @ApiOperation({
    summary: 'Mendapatkan daftar referensi Kabupaten/Kota',
    description:
      'Mengambil hingga 1000 baris data dari tabel [konseldatabase20241].[dbo].[Ref_Kab_Kota]',
  })
  @ApiResponse({
    status: 200,
    description: 'Data referensi berhasil diambil',
    type: RefKabKotaResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Terjadi kesalahan koneksi atau query ke SQL Server',
  })
  async getKabKota() {
    try {
      const data = await this.referensiService.getRefKabKota();
      return {
        statusCode: HttpStatus.OK,
        message: 'Data referensi kabupaten/kota berhasil diambil',
        total: data.length,
        data,
      };
    } catch (error) {
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Gagal mengambil data dari database SQL Server',
          error: error instanceof Error ? error.message : String(error),
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
