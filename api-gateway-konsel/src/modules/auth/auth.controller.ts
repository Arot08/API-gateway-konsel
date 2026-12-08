import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';

@ApiTags('Autentikasi Dashboard')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login pengguna internal dashboard',
    description:
      'Masuk menggunakan email atau username dan password. Menghasilkan Access Token (15m) dan Refresh Token (7d).',
  })
  @ApiResponse({
    status: 200,
    description: 'Login berhasil, token diterbitkan',
  })
  @ApiResponse({
    status: 401,
    description: 'Email/username atau kata sandi tidak cocok',
  })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Memperbarui sesi token dashboard (Rotasi Refresh Token)',
    description:
      'Menukarkan Refresh Token lama untuk mendapatkan Access Token baru dan Refresh Token baru yang telah dirotasi.',
  })
  @ApiResponse({
    status: 200,
    description: 'Token berhasil diperbarui',
  })
  @ApiResponse({
    status: 401,
    description: 'Refresh token tidak valid atau telah kedaluwarsa',
  })
  async refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refresh(refreshTokenDto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Logout dan pencabutan sesi dashboard',
    description: 'Mencabut refresh token yang aktif untuk mengakhiri sesi login.',
  })
  @ApiResponse({
    status: 200,
    description: 'Sesi berhasil diakhiri',
  })
  async logout(
    @CurrentUser('id') userId: string,
    @Body() body?: LogoutDto,
  ) {
    return this.authService.logout(userId, body?.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Mendapatkan profil dan hak akses pengguna aktif',
    description:
      'Mengambil informasi akun dashboard, daftar peran (roles), dan izin (permissions) yang sedang login.',
  })
  @ApiResponse({
    status: 200,
    description: 'Profil pengguna berhasil didapatkan',
  })
  async getProfile(@CurrentUser() user: any) {
    return {
      statusCode: HttpStatus.OK,
      data: user,
    };
  }
}

