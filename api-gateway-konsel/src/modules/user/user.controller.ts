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
  ApiExcludeController,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { ScopesGuard } from '../../common/guards/scopes.guard.js';
import type { AuthenticatedDashboardUser } from '../../common/utils/permission-scope.util.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserService } from './user.service.js';

@ApiExcludeController()
@ApiTags('Manajemen Pengguna & Peran Dashboard')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, ScopesGuard)
@Controller('api/v1')
export class UserController {
  constructor(private readonly userService: UserService) {}

  // -------------------------------------------------------------
  // PENGGUNA (USERS)
  // -------------------------------------------------------------

  @Get('users')
  @RequirePermissions('users:read:own', 'users:read:org', 'users:read:all')
  @ApiOperation({
    summary: 'Daftar pengguna dashboard sesuai cakupan scope (own/org/all)',
  })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'role', required: false })
  async getUsers(
    @CurrentUser() actor: AuthenticatedDashboardUser,
    @Query('search') search?: string,
    @Query('role') role?: string,
  ) {
    return this.userService.getUsers(actor, search, role);
  }

  @Post('users')
  @RequirePermissions('users:create')
  @ApiOperation({ summary: 'Tambah pengguna dashboard baru' })
  @ApiResponse({ status: 201, description: 'Pengguna berhasil dibuat.' })
  async createUser(
    @Body() dto: CreateUserDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.userService.createUser(dto, actor);
  }

  @Get('users/:id')
  @RequirePermissions('users:read:own', 'users:read:org', 'users:read:all')
  @ApiOperation({ summary: 'Detail akun pengguna berdasarkan ID' })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async getUserById(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.userService.getUserById(id, actor);
  }

  @Patch('users/:id')
  @RequirePermissions('users:update:own', 'users:update:org', 'users:update:all')
  @ApiOperation({ summary: 'Perbarui data pengguna' })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async updateUser(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.userService.updateUser(id, dto, actor);
  }

  @Patch('users/:id/status')
  @RequirePermissions('users:update:own', 'users:update:org', 'users:update:all')
  @ApiOperation({ summary: 'Ubah status aktif / nonaktif pengguna' })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async toggleStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.userService.toggleStatus(id, dto, actor);
  }

  @Delete('users/:id')
  @RequirePermissions('users:delete:own', 'users:delete:org', 'users:delete:all')
  @ApiOperation({ summary: 'Hapus pengguna dashboard' })
  @ApiParam({ name: 'id', description: 'UUID pengguna' })
  async deleteUser(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.userService.deleteUser(id, actor);
  }

  // -------------------------------------------------------------
  // PERAN & HAK AKSES (ROLES & PERMISSIONS)
  // -------------------------------------------------------------

  @Get('roles')
  @RequirePermissions(
    'roles:read:all',
    'users:read:own',
    'users:read:org',
    'users:read:all',
    'users:create',
  )
  @ApiOperation({ summary: 'Daftar peran (roles) dan matriks hak aksesnya' })
  async getRoles() {
    return this.userService.getRoles();
  }

  @Post('roles')
  @RequirePermissions('roles:create')
  @ApiOperation({ summary: 'Tambah peran baru beserta matriks hak aksesnya' })
  async createRole(@Body() dto: CreateRoleDto) {
    return this.userService.createRole(dto);
  }

  @Put('roles/:id')
  @RequirePermissions('roles:update:all')
  @ApiOperation({ summary: 'Perbarui matriks hak akses pada peran' })
  @ApiParam({ name: 'id', description: 'ID integer peran' })
  async updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.userService.updateRole(id, dto);
  }

  @Delete('roles/:id')
  @RequirePermissions('roles:delete:all')
  @ApiOperation({ summary: 'Hapus peran kustom' })
  @ApiParam({ name: 'id', description: 'ID integer peran' })
  async deleteRole(@Param('id', ParseIntPipe) id: number) {
    return this.userService.deleteRole(id);
  }

  @Get('permissions')
  @RequirePermissions('roles:read:all', 'roles:create', 'roles:update:all')
  @ApiOperation({ summary: 'Daftar seluruh master permission sistem & menu' })
  async getPermissions() {
    return this.userService.getPermissions();
  }
}
