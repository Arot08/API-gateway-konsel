import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import net from 'node:net';

@ValidatorConstraint({ name: 'isIpOrCidr', async: false })
export class IsIpOrCidrConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed) return false;

    if (trimmed.includes('/')) {
      const parts = trimmed.split('/');
      if (parts.length !== 2) return false;
      const [addr, prefixStr] = parts;
      if (!/^\d+$/.test(prefixStr)) return false;
      const prefix = Number(prefixStr);
      const version = net.isIP(addr.trim());
      if (version === 4) return prefix >= 0 && prefix <= 32;
      if (version === 6) return prefix >= 0 && prefix <= 128;
      return false;
    }

    return net.isIP(trimmed) !== 0;
  }

  defaultMessage(): string {
    return 'Format alamat IP tidak valid. Gunakan IPv4, IPv6, atau subnet CIDR yang valid (contoh: 192.168.1.50 atau 10.0.0.0/24).';
  }
}

export class AddIpWhitelistDto {
  @ApiProperty({
    example: '192.168.1.50',
    description: 'Alamat IP v4, IPv6, atau subnet CIDR server aplikasi',
  })
  @IsNotEmpty()
  @IsString()
  @Validate(IsIpOrCidrConstraint)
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

