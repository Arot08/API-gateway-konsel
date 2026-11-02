import { ApiProperty } from '@nestjs/swagger';

export class RefKabKotaDto {
  @ApiProperty({ example: 74, description: 'Kode Provinsi' })
  Kd_Prov: number | string;

  @ApiProperty({ example: 5, description: 'Kode Kabupaten/Kota' })
  Kd_Kab_Kota: number | string;

  @ApiProperty({ example: 'KAB. KONAWE SELATAN', description: 'Nama Kabupaten atau Kota' })
  Nm_Kab_Kota: string;
}

export class RefKabKotaResponseDto {
  @ApiProperty({ example: 200, description: 'HTTP Status Code' })
  statusCode: number;

  @ApiProperty({
    example: 'Data referensi kabupaten/kota berhasil diambil',
    description: 'Pesan respons',
  })
  message: string;

  @ApiProperty({ example: 1, description: 'Jumlah data yang ditemukan' })
  total: number;

  @ApiProperty({
    type: [RefKabKotaDto],
    description: 'Daftar data referensi kabupaten/kota',
  })
  data: RefKabKotaDto[];
}
