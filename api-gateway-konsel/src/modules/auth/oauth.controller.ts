import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../../common/decorators/require-permissions.decorator.js';
import { AuthService } from './auth.service.js';
import { OAuthTokenDto } from './dto/oauth-token.dto.js';

@ApiTags('OAuth 2.0 Token (Aplikasi Eksternal)')
@Controller('api/v1/oauth')
export class OAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Penerbitan Token OAuth 2.0 Client Credentials',
    description:
      'Endpoint standar OAuth 2.0 (RFC 6749) untuk penukaran client_id dan client_secret aplikasi eksternal menjadi JWT Bearer Access Token (masa berlaku 1 jam). Memeriksa status persetujuan aplikasi dan whitelist IP.',
  })
  @ApiResponse({
    status: 200,
    description: 'Access Token berhasil diterbitkan',
  })
  @ApiResponse({
    status: 401,
    description: 'Kredensial client_id atau client_secret tidak valid',
  })
  @ApiResponse({
    status: 403,
    description:
      'Aplikasi belum disetujui (PENDING) atau IP pengirim tidak ada di whitelist',
  })
  async issueToken(@Body() oauthDto: OAuthTokenDto, @Req() req: Request) {
    // Gunakan req.ip (mengikuti konfigurasi Express trust proxy yang aman, bukan membaca X-Forwarded-For mentah)
    const clientIp = req.ip || req.socket.remoteAddress;

    return this.authService.issueOAuthToken(oauthDto, clientIp);
  }
}

