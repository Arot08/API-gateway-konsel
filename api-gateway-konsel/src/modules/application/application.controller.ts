import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { ApplicationService } from './application.service.js';
import { AddIpWhitelistDto } from './dto/add-ip.dto.js';
import { AddVillageAccessDto } from './dto/add-village.dto.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationStatusDto } from './dto/update-status.dto.js';

@ApiTags('Manajemen Registrasi Aplikasi Eksternal')
@Controller('api/v1/applications')
export class ApplicationController {
  constructor(private readonly appService: ApplicationService) {}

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
  @Post(':id/villages')
  @ApiBearerAuth('JWT-Auth')
  @ApiOperation({
    summary: 'Tambahkan otorisasi kode desa ke aplikasi',
    description:
      'Menambahkan hak akses data desa. Format kode desa dengan atau tanpa titik akan dinormalisasi secara otomatis.',
  })
  @ApiParam({ name: 'id', description: 'UUID Aplikasi' })
  async addVillageAccess(
    @Param('id') id: string,
    @Body() dto: AddVillageAccessDto,
  ) {
    return this.appService.addVillageAccess(id, dto);
  }
}

