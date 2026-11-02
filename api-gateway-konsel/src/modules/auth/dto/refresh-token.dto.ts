import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Refresh token yang diperoleh saat login untuk memperpanjang sesi',
    example: '5f9a2b1c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a',
  })
  @IsNotEmpty({ message: 'Refresh token tidak boleh kosong' })
  @IsString({ message: 'Refresh token harus berupa string' })
  refreshToken!: string;
}

