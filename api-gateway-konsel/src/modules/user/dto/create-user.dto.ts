import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    example: 'Budi Prasetyo',
    description: 'Nama lengkap pengguna',
  })
  @IsNotEmpty({ message: 'Nama lengkap tidak boleh kosong' })
  @IsString()
  fullName!: string;

  @ApiProperty({
    example: 'budi@konselkab.go.id',
    description: 'Alamat email pengguna (unik)',
  })
  @IsNotEmpty({ message: 'Email tidak boleh kosong' })
  @IsEmail({}, { message: 'Format email tidak valid' })
  email!: string;

  @ApiProperty({
    example: 'budipras',
    description: 'Username unik untuk login dashboard',
  })
  @IsNotEmpty({ message: 'Username tidak boleh kosong' })
  @IsString()
  username!: string;

  @ApiProperty({
    example: 'PasswordKuat2026!',
    description: 'Kata sandi minimal 8 karakter',
  })
  @IsNotEmpty({ message: 'Kata sandi tidak boleh kosong' })
  @MinLength(8, { message: 'Kata sandi minimal 8 karakter' })
  @IsString()
  password!: string;

  @ApiProperty({
    example: 2,
    description: 'ID Peran (Role ID) yang diberikan kepada pengguna',
  })
  @IsNotEmpty({ message: 'Peran wajib dipilih' })
  @Type(() => Number)
  @IsInt({ message: 'Role ID harus berupa angka integer' })
  roleId!: number;

  @ApiPropertyOptional({
    example: 'uuid-organisasi',
    description: 'ID Master Organisasi / OPD milik pengguna (opsional)',
  })
  @IsOptional()
  @IsString()
  organizationId?: string | null;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Status akun aktif atau nonaktif',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

