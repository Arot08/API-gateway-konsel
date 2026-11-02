import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';

export class UpdateApplicationStatusDto {
  @ApiProperty({
    example: 'APPROVED',
    enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'],
    description: 'Status persetujuan aplikasi oleh Admin Dashboard',
  })
  @IsNotEmpty()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'], {
    message:
      'Status harus berupa salah satu dari: PENDING, APPROVED, REJECTED, SUSPENDED',
  })
  status!: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
}

