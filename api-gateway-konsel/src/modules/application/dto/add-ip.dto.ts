import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AddIpWhitelistDto {
  @ApiProperty({
    example: '192.168.1.50',
    description: 'Alamat IP v4, IPv6, atau subnet CIDR server aplikasi',
  })
  @IsNotEmpty()
  @IsString()
  ipAddress!: string;

  @ApiPropertyOptional({
    example: 'Server Web Utama Kantor Desa Lapoa',
    description: 'Keterangan identitas server IP',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateIpWhitelistDto extends AddIpWhitelistDto {}

