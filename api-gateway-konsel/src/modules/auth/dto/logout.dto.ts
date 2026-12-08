import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({
    description:
      'Refresh token sesi yang akan dicabut. Jika dikosongkan, seluruh sesi aktif akun akan dicabut.',
  })
  @IsOptional()
  @IsString({ message: 'refreshToken harus berupa teks' })
  refreshToken?: string;
}
