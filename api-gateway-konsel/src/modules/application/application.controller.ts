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
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import { ScopesGuard } from '../../common/guards/scopes.guard.js';
import type { AuthenticatedDashboardUser } from '../../common/utils/permission-scope.util.js';
import { ApplicationService } from './application.service.js';
import { AddIpWhitelistDto, UpdateIpWhitelistDto } from './dto/add-ip.dto.js';
import { UpdateVillageAccessDto } from './dto/add-village.dto.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationDto } from './dto/update-application.dto.js';
import { UpdateApplicationScopesDto } from './dto/update-scopes.dto.js';
import { UpdateApplicationStatusDto } from './dto/update-status.dto.js';

@ApiTags('Manajemen Registrasi Aplikasi Eksternal')
@Controller('api/v1/applications')
export class ApplicationController {
  constructor(private readonly appService: ApplicationService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  @ApiOperation({
    summary: 'Registrasi aplikasi pihak ketiga / OPD baru',
    description:
      'Mendaftarkan aplikasi baru. Jika dipanggil oleh pengguna dashboard, wajib memiliki izin applications:create dan kepemilikan otomatis dicatat.',
  })
  @ApiResponse({
    status: 201,
    description:
      'Aplikasi berhasil didaftarkan. Simpan client_secret yang dimunculkan.',
  })
  async register(
    @Body() dto: CreateApplicationDto,
    @CurrentUser() actor?: AuthenticatedDashboardUser | null,
  ) {
    return this.appService.registerApplication(dto, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'applications:read:own',
    'applications:read:org',
    'applications:read:all',
    'whitelist:read:own',
    'whitelist:read:org',
    'whitelist:read:all',
    'credentials:read:own',
    'credentials:read:org',
    'credentials:read:all',
  )
  @Get()
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Daftar aplikasi terdaftar sesuai cakupan hak akses (own/org/all)',
  })
  async listApplications(@CurrentUser() actor: AuthenticatedDashboardUser) {
    return this.appService.listApplications(actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'applications:read:own',
    'applications:read:org',
    'applications:read:all',
    'whitelist:read:own',
    'whitelist:read:org',
    'whitelist:read:all',
    'credentials:read:own',
    'credentials:read:org',
    'credentials:read:all',
  )
  @Get(':id')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Detail aplikasi eksternal berdasarkan ID',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async getApplicationById(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.getApplicationById(id, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'applications:update:own',
    'applications:update:org',
    'applications:update:all',
  )
  @Patch(':id')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Perbarui metadata aplikasi (nama, organisasi, kuota rate limit)',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateApplication(
    @Param('id') id: string,
    @Body() dto: UpdateApplicationDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.updateApplication(id, dto, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'applications:delete:own',
    'applications:delete:org',
    'applications:delete:all',
  )
  @Delete(':id')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Hapus aplikasi eksternal',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async deleteApplication(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.deleteApplication(id, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions('applications:approve')
  @Patch(':id/status')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Ubah status persetujuan aplikasi (Setujui / Nonaktifkan)',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateApplicationStatusDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.updateStatus(id, dto, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'whitelist:create:own',
    'whitelist:create:org',
    'whitelist:create:all',
  )
  @Post(':id/whitelists')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Tambahkan IP ke daftar putih (Whitelist) aplikasi',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async addIpWhitelist(
    @Param('id') id: string,
    @Body() dto: AddIpWhitelistDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.addIpWhitelist(id, dto, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'whitelist:update:own',
    'whitelist:update:org',
    'whitelist:update:all',
  )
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
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.updateIpWhitelist(id, ipId, dto, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'whitelist:delete:own',
    'whitelist:delete:org',
    'whitelist:delete:all',
  )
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
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.deleteIpWhitelist(id, ipId, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'whitelist:update:own',
    'whitelist:update:org',
    'whitelist:update:all',
    'whitelist:create:own',
    'whitelist:create:org',
    'whitelist:create:all',
  )
  @Put(':id/villages')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Perbarui/edit daftar otorisasi desa aplikasi (sinkronisasi penuh)',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateVillageAccess(
    @Param('id') id: string,
    @Body() dto: UpdateVillageAccessDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.updateVillageAccess(id, dto, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'whitelist:delete:own',
    'whitelist:delete:org',
    'whitelist:delete:all',
  )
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
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.removeVillageAccess(id, villageCode, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'credentials:reveal:own',
    'credentials:reveal:org',
    'credentials:reveal:all',
  )
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':id/reveal-secret')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Buka / dekripsi Client Secret utuh aplikasi sesuai cakupan scope',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async revealClientSecret(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.revealClientSecret(id, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'credentials:rotate:own',
    'credentials:rotate:org',
    'credentials:rotate:all',
  )
  @Post(':id/rotate-secret')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Rotasi / terbitkan ulang Client Secret aplikasi eksternal',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async rotateClientSecret(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.rotateClientSecret(id, actor);
  }

  @UseGuards(JwtAuthGuard, ScopesGuard)
  @RequirePermissions(
    'applications:scopes:own',
    'applications:scopes:org',
    'applications:scopes:all',
    'applications:update:own',
    'applications:update:org',
    'applications:update:all',
  )
  @Put(':id/scopes')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Perbarui cakupan izin / scope API aplikasi eksternal',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async updateScopes(
    @Param('id') id: string,
    @Body() dto: UpdateApplicationScopesDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.appService.updateScopes(id, dto, actor);
  }
}
