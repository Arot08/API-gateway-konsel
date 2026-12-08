import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExcludeController,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { ScopesGuard } from '../../common/guards/scopes.guard.js';
import type { AuthenticatedDashboardUser } from '../../common/utils/permission-scope.util.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import { OrganizationService } from './organization.service.js';

@ApiExcludeController()
@ApiTags('Master Organisasi / OPD')
@ApiBearerAuth('JWT-Auth')
@UseGuards(JwtAuthGuard, ScopesGuard)
@Controller('api/v1/organizations')
export class OrganizationController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get('options')
  @ApiOperation({
    summary: 'Daftar opsi organisasi aktif untuk dropdown form',
  })
  async getOptions(@CurrentUser() actor: AuthenticatedDashboardUser) {
    return this.orgService.getOptions(actor);
  }

  @Get()
  @RequirePermissions(
    'organizations:read:own',
    'organizations:read:org',
    'organizations:read:all',
  )
  @ApiOperation({ summary: 'Daftar master organisasi sesuai cakupan hak akses' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'isActive', required: false })
  async listOrganizations(
    @CurrentUser() actor: AuthenticatedDashboardUser,
    @Query('search') search?: string,
    @Query('type') type?: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.orgService.listOrganizations(actor, { search, type, isActive });
  }

  @Get(':id')
  @RequirePermissions(
    'organizations:read:own',
    'organizations:read:org',
    'organizations:read:all',
  )
  @ApiParam({ name: 'id', description: 'UUID Organisasi' })
  async getOrganizationById(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.orgService.getOrganizationById(id, actor);
  }

  @Post()
  @RequirePermissions('organizations:create')
  @ApiOperation({ summary: 'Tambah data master organisasi / OPD baru' })
  async createOrganization(
    @Body() dto: CreateOrganizationDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.orgService.createOrganization(dto, actor);
  }

  @Patch(':id')
  @RequirePermissions(
    'organizations:update:own',
    'organizations:update:org',
    'organizations:update:all',
  )
  @ApiParam({ name: 'id', description: 'UUID Organisasi' })
  @ApiOperation({ summary: 'Perbarui data organisasi' })
  async updateOrganization(
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.orgService.updateOrganization(id, dto, actor);
  }

  @Delete(':id')
  @RequirePermissions(
    'organizations:delete:own',
    'organizations:delete:org',
    'organizations:delete:all',
  )
  @ApiParam({ name: 'id', description: 'UUID Organisasi' })
  @ApiOperation({ summary: 'Hapus data organisasi' })
  async deleteOrganization(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedDashboardUser,
  ) {
    return this.orgService.deleteOrganization(id, actor);
  }
}
