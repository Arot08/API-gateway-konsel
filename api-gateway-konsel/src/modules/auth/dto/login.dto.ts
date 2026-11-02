import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin@konselkab.go.id',
    description: 'Email atau Username akun pengguna dashboard',
  })
  @IsNotEmpty({ message: 'Email atau username tidak boleh kosong' })
  @IsString({ message: 'Format email atau username harus berupa teks' })
  identifier!: string;

  @ApiProperty({
    example: 'AdminKonsel2026!',
    description: 'Kata sandi akun pengguna dashboard',
  })
  @IsNotEmpty({ message: 'Password tidak boleh kosong' })
  @IsString({ message: 'Format password harus berupa teks' })
  @MinLength(6, { message: 'Password minimal 6 karakter' })
  password!: string;
}

