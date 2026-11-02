import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty } from 'class-validator';

export class UpdateUserStatusDto {
  @ApiProperty({
    example: true,
    description: 'Status akun: true (aktif) atau false (nonaktif)',
  })
  @IsNotEmpty({ message: 'Status tidak boleh kosong' })
  @IsBoolean({ message: 'Status harus bernilai boolean (true/false)' })
  isActive!: boolean;
}

