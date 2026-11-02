import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ReferensiService } from './referensi.service.js';
import { RefKabKotaResponseDto } from './dto/ref-kab-kota.dto.js';

@ApiTags('Referensi Wilayah')
@Controller(['api/ref-kab-kota', 'ref-kab-kota'])
export class ReferensiController {
  constructor(private readonly referensiService: ReferensiService) {}

  /**
   * Endpoint GET: Mengambil daftar referensi kabupaten/kota
   * URL: GET http://localhost:3000/api/ref-kab-kota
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
