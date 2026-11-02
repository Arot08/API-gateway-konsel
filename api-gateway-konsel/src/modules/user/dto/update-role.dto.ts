import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpdateRoleDto {
  @ApiPropertyOptional({
    example: 'OPERATOR_DESA_UPDATED',
    description: 'Nama peran baru',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    example: 'Deskripsi peran diperbarui',
    description: 'Deskripsi tugas peran',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: ['menu:dashboard', 'menu:siskeudes', 'menu:monitoring'],
    description: 'Daftar kode permission baru yang ditetapkan ke peran ini',
  })
  @IsOptional()
  @IsArray()
  permissionCodes?: string[];
}

