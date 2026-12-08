import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { ApplicationService } from './application.service.js';
import { AddIpWhitelistDto, UpdateIpWhitelistDto } from './dto/add-ip.dto.js';
import { UpdateVillageAccessDto } from './dto/add-village.dto.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationStatusDto } from './dto/update-status.dto.js';
import { UpdateApplicationScopesDto } from './dto/update-scopes.dto.js';

@ApiTags('Manajemen Registrasi Aplikasi Eksternal')
@Controller('api/v1/applications')
export class ApplicationController {
  constructor(private readonly appService: ApplicationService) { }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  @ApiOperation({
    summary: 'Registrasi aplikasi pihak ketiga / desa baru',
    description:
      'Mendaftarkan aplikasi baru. Menghasilkan client_id dan client_secret. Status awal aplikasi adalah PENDING hingga disetujui oleh admin dashboard.',
  })
  @ApiResponse({
    status: 201,
    description:
      'Aplikasi berhasil didaftarkan. Simpan client_secret yang dimunculkan.',
  })
  async register(@Body() dto: CreateApplicationDto) {
    return this.appService.registerApplication(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Get()
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Daftar seluruh aplikasi eksternal terdaftar (Admin Dashboard)',
    description:
      'Melihat daftar aplikasi, status persetujuan, kuota rate limit, scopes, dan daftar desa yang diotorisasi.',
  })
  async listApplications() {
    return this.appService.listApplications();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Get(':id')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Detail aplikasi eksternal berdasarkan ID',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async getApplicationById(@Param('id') id: string) {
    return this.appService.getApplicationById(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Patch(':id/status')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Ubah status persetujuan aplikasi (Setujui / Nonaktifkan)',
    description:
      'Mengubah status aplikasi menjadi APPROVED (aktif dan dapat menerbitkan token), REJECTED, atau SUSPENDED.',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateApplicationStatusDto,
  ) {
    return this.appService.updateStatus(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Post(':id/whitelists')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Tambahkan IP ke daftar putih (Whitelist) aplikasi',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async addIpWhitelist(
    @Param('id') id: string,
    @Body() dto: AddIpWhitelistDto,
  ) {
    return this.appService.addIpWhitelist(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Put(':id/whitelists/:ipId')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Perbarui/edit alamat IP whitelist aplikasi',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  @ApiParam({ name: 'ipId', description: 'ID IP Whitelist' })
  async updateIpWhitelist(
    @Param('id') id: string,
    @Param('ipId', ParseIntPipe) ipId: number,
    @Body() dto: UpdateIpWhitelistDto,
  ) {
    return this.appService.updateIpWhitelist(id, ipId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Delete(':id/whitelists/:ipId')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Hapus satu alamat IP dari whitelist aplikasi',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  @ApiParam({ name: 'ipId', description: 'ID IP Whitelist' })
  async deleteIpWhitelist(
    @Param('id') id: string,
    @Param('ipId', ParseIntPipe) ipId: number,
  ) {
    return this.appService.deleteIpWhitelist(id, ipId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Put(':id/villages')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Perbarui/edit daftar otorisasi desa aplikasi (sinkronisasi penuh)',
    description:
      'Menggantikan seluruh daftar otorisasi desa untuk aplikasi ini sesuai pilihan yang diberikan.',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateVillageAccess(
    @Param('id') id: string,
    @Body() dto: UpdateVillageAccessDto,
  ) {
    return this.appService.updateVillageAccess(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Delete(':id/villages/:villageCode')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Cabut satu otorisasi kode desa dari aplikasi',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  @ApiParam({ name: 'villageCode', description: 'Kode Desa (cth: 01.2003)' })
  async removeVillageAccess(
    @Param('id') id: string,
    @Param('villageCode') villageCode: string,
  ) {
    return this.appService.removeVillageAccess(id, villageCode);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':id/reveal-secret')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Buka / dekripsi Client Secret utuh aplikasi (Khusus SUPER_ADMIN)',
    description:
      'Mendekripsi Client Secret dari penyimpanan AES-256-GCM secara on-demand untuk kebutuhan operasional Super Admin. Akses dicatat di log audit.',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async revealClientSecret(
    @Param('id') id: string,
    @CurrentUser('username') username: string,
  ) {
    return this.appService.revealClientSecret(id, username);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post(':id/rotate-secret')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Rotasi / terbitkan ulang Client Secret aplikasi eksternal',
    description:
      'Menghasilkan client_secret baru dan menonaktifkan secret lama. Secret baru hanya ditampilkan satu kali pada respons ini.',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async rotateClientSecret(@Param('id') id: string) {
    return this.appService.rotateClientSecret(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN_OPD')
  @Put(':id/scopes')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Perbarui cakupan izin / scope API aplikasi eksternal',
    description:
      'Memperbarui daftar API dan scope OAuth 2.0 yang dapat dipanggil oleh aplikasi eksternal.',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateScopes(
    @Param('id') id: string,
    @Body() dto: UpdateApplicationScopesDto,
  ) {
    return this.appService.updateScopes(id, dto);
  }
}

