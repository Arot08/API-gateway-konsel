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
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiExcludeController,
} from '@nestjs/swagger';
import { Roles } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserService } from './user.service.js';
@ApiExcludeController()
@ApiTags('Manajemen Pengguna & Peran Dashboard')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
@Controller('api/v1')
export class UserController {
  constructor(private readonly userService: UserService) { }

  // -------------------------------------------------------------
  // PENGGUNA (USERS)
  // -------------------------------------------------------------

  @Get('users')
  @ApiOperation({
    summary: 'Daftar seluruh pengguna dashboard',
    description:
      'Mengambil daftar pengguna, peran yang dimiliki, dan hak akses menu yang terhubung. Dapat difilter berdasarkan pencarian kata kunci atau peran.',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Pencarian nama, email, atau username',
  })
  @ApiQuery({
    name: 'role',
    required: false,
    description: 'Filter berdasarkan nama peran (misal: ADMIN_OPD)',
  })
  async getUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
  ) {
    return this.userService.getUsers(search, role);
  }

  @Post('users')
  @ApiOperation({
    summary: 'Tambah pengguna dashboard baru',
    description:
      'Mendaftarkan pengguna baru ke sistem dashboard API Gateway dan mengaitkannya ke suatu peran.',
  })
  @ApiResponse({
    status: 201,
    description: 'Pengguna berhasil dibuat.',
  })
  async createUser(@Body() dto: CreateUserDto) {
    return this.userService.createUser(dto);
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Detail akun pengguna berdasarkan ID' })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async getUserById(@Param('id') id: string) {
    return this.userService.getUserById(id);
  }

  @Patch('users/:id')
  @ApiOperation({
    summary: 'Perbarui data pengguna',
    description: 'Mengubah nama lengkap, email, username, peran, atau kata sandi pengguna.',
  })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async updateUser(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.userService.updateUser(id, dto);
  }

  @Patch('users/:id/status')
  @ApiOperation({
    summary: 'Ubah status aktif / nonaktif pengguna',
    description: 'Mengaktifkan atau menonaktifkan akses login pengguna ke portal dashboard.',
  })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async toggleStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.userService.toggleStatus(id, dto);
  }

  @Delete('users/:id')
  @ApiOperation({
    summary: 'Hapus pengguna dashboard',
    description: 'Menghapus akun pengguna dari database operasional.',
  })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async deleteUser(@Param('id') id: string) {
    return this.userService.deleteUser(id);
  }

  // -------------------------------------------------------------
  // PERAN & HAK AKSES MENU (ROLES & PERMISSIONS)
  // -------------------------------------------------------------

  @Get('roles')
  @ApiOperation({
    summary: 'Daftar peran (roles) dan izin menunya',
    description:
      'Mengambil daftar seluruh peran di sistem beserta hak akses menu dan jumlah pengguna yang terikat.',
  })
  async getRoles() {
    return this.userService.getRoles();
  }

  @Post('roles')
  @ApiOperation({
    summary: 'Tambah peran baru beserta pilihan izin menunya',
    description:
      'Mendefinisikan peran baru dan memilih menu apa saja di client yang dapat diakses oleh peran tersebut.',
  })
  async createRole(@Body() dto: CreateRoleDto) {
    return this.userService.createRole(dto);
  }

  @Put('roles/:id')
  @ApiOperation({
    summary: 'Perbarui hak akses menu / izin pada peran',
    description:
      'Memperbarui daftar centang menu client yang boleh diakses oleh pemegang peran ini.',
  })
  @ApiParam({ name: 'id', description: 'ID integer peran' })
  async updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.userService.updateRole(id, dto);
  }

  @Delete('roles/:id')
  @ApiOperation({
    summary: 'Hapus peran kustom',
    description:
      'Menghapus peran kustom yang tidak lagi digunakan dan belum memiliki anggota pengguna.',
  })
  @ApiParam({ name: 'id', description: 'ID integer peran' })
  async deleteRole(@Param('id', ParseIntPipe) id: number) {
    return this.userService.deleteRole(id);
  }

  @Get('permissions')
  @ApiOperation({
    summary: 'Daftar seluruh master permission sistem & menu',
    description:
      'Mengambil seluruh kode izin termasuk kategori MENU_ACCESS untuk formulir checkbox di client.',
  })
  async getPermissions() {
    return this.userService.getPermissions();
  }
}

