import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({
    example: 'Budi Prasetyo S.Kom',
    description: 'Nama lengkap pengguna',
  })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({
    example: 'budi_baru@konselkab.go.id',
    description: 'Alamat email pengguna baru',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @ApiPropertyOptional({
    example: 'budipras2026',
    description: 'Username baru',
  })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({
    example: 'PasswordBaru2026!',
    description: 'Kosongkan jika tidak ingin mengubah kata sandi (minimal 8 karakter)',
  })
  @IsOptional()
  @MinLength(8, { message: 'Kata sandi minimal 8 karakter' })
  @IsString()
  password?: string;

  @ApiPropertyOptional({
    example: 2,
    description: 'ID Peran baru',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Role ID harus berupa angka integer' })
  roleId?: number;

  @ApiPropertyOptional({
    example: 'uuid-organisasi',
    description: 'ID Master Organisasi / OPD milik pengguna (null untuk melepas)',
  })
  @IsOptional()
  @IsString()
  organizationId?: string | null;

  @ApiPropertyOptional({
    example: true,
    description: 'Status akun aktif',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

