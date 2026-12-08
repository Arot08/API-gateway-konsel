import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class OAuthTokenDto {
  @ApiProperty({
    example: 'client_credentials',
    description: 'Tipe izin OAuth 2.0 (wajib: client_credentials)',
  })
  @IsNotEmpty({ message: 'grant_type wajib diisi' })
  @Equals('client_credentials', {
    message: 'grant_type harus bernilai "client_credentials"',
  })
  grant_type!: string;

  @ApiProperty({
    example: 'ksl_app_xxxxxxxx',
    description: 'Client ID resmi aplikasi yang terdaftar di API Gateway',
  })
  @IsNotEmpty({ message: 'client_id wajib diisi' })
  @IsString({ message: 'client_id harus berupa teks' })
  client_id!: string;

  @ApiProperty({
    example: 'sec_xxxxxxxxxxxxxxxxxxxxxxxx',
    description: 'Client Secret rahasia aplikasi',
  })
  @IsNotEmpty({ message: 'client_secret wajib diisi' })
  @IsString({ message: 'client_secret harus berupa teks' })
  client_secret!: string;

  @ApiPropertyOptional({
    example: 'siskeudes:wilayah:read',
    description: 'Cakupan izin (scopes) yang diminta (pisahkan spasi jika banyak)',
  })
  @IsOptional()
  @IsString()
  scope?: string;
}

