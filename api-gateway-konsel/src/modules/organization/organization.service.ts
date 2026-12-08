import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  assertRecordScope,
  buildOwnershipWhere,
  hasActionPermission,
  resolveBestScope,
  resolveScope,
  type AuthenticatedDashboardUser,
} from '../../common/utils/permission-scope.util.js';
import { PrismaService } from '../../database/prisma.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';

@Injectable()
export class OrganizationService {
  private readonly logger = new Logger(OrganizationService.name);

  constructor(private readonly prisma: PrismaService) {}

  private normalizeCode(code: string): string {
    return code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]+/g, '_');
  }

  /**
   * Daftar seluruh organisasi terfilter sesuai scope (own / org / all)
   */
  async listOrganizations(
    actor: AuthenticatedDashboardUser,
    filters?: { search?: string; type?: string; isActive?: string },
  ) {
    const scope = resolveScope(actor, 'organizations', 'read');
    const ownershipWhere = buildOwnershipWhere(scope, actor, {
      orgSelfIdMatch: true,
    });

    const andConditions: any[] = [];
    if (Object.keys(ownershipWhere).length > 0) {
      andConditions.push(ownershipWhere);
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      andConditions.push({
        OR: [
          { code: { contains: q } },
          { name: { contains: q } },
          { description: { contains: q } },
        ],
      });
    }

    if (filters?.type?.trim()) {
      andConditions.push({ type: filters.type.trim().toUpperCase() });
    }

    if (filters?.isActive === 'true') {
      andConditions.push({ isActive: true });
    } else if (filters?.isActive === 'false') {
      andConditions.push({ isActive: false });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const items = await this.prisma.organization.findMany({
      where,
      include: {
        createdBy: {
          select: { id: true, fullName: true, username: true },
        },
        _count: {
          select: { users: true, clientApps: true },
        },
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    return {
      statusCode: 200,
      total: items.length,
      scope,
      data: items.map((org) => ({
        id: org.id,
        code: org.code,
        name: org.name,
        type: org.type,
        description: org.description,
        isActive: org.isActive,
        createdByUserId: org.createdByUserId,
        createdBy: org.createdBy,
        userCount: org._count.users,
        appCount: org._count.clientApps,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
      })),
    };
  }

  /**
   * Daftar opsi organisasi aktif untuk dropdown di form Pengguna / Aplikasi
   */
  async getOptions(actor: AuthenticatedDashboardUser) {
    const bestScope = resolveBestScope(actor, [
      ['organizations', 'read'],
      ['users', 'read'],
      ['applications', 'read'],
    ]);

    let where: any = { isActive: true };
    if (bestScope !== 'all') {
      if (actor.organizationId) {
        where = {
          isActive: true,
          OR: [{ id: actor.organizationId }, { createdByUserId: actor.id }],
        };
      } else {
        where = { isActive: true, createdByUserId: actor.id };
      }
    }

    const items = await this.prisma.organization.findMany({
      where,
      select: {
        id: true,
        code: true,
        name: true,
        type: true,
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    return {
      statusCode: 200,
      data: items,
    };
  }

  /**
   * Detail satu organisasi
   */
  async getOrganizationById(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'organizations', 'read');
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: { id: true, fullName: true, username: true },
        },
        _count: {
          select: { users: true, clientApps: true },
        },
      },
    });

    if (!org) {
      throw new NotFoundException(`Organisasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, org, {
      orgSelfIdMatch: true,
      actionLabel: 'melihat',
    });

    return {
      statusCode: 200,
      data: {
        id: org.id,
        code: org.code,
        name: org.name,
        type: org.type,
        description: org.description,
        isActive: org.isActive,
        createdByUserId: org.createdByUserId,
        createdBy: org.createdBy,
        userCount: org._count.users,
        appCount: org._count.clientApps,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
      },
    };
  }

  /**
   * Menambahkan organisasi / OPD baru
   */
  async createOrganization(
    dto: CreateOrganizationDto,
    actor: AuthenticatedDashboardUser,
  ) {
    if (!hasActionPermission(actor, 'organizations:create')) {
      throw new ForbiddenException(
        'Anda tidak memiliki izin untuk menambah data organisasi.',
      );
    }

    const code = this.normalizeCode(dto.code);
    const existing = await this.prisma.organization.findUnique({
      where: { code },
    });
    if (existing) {
      throw new ConflictException(`Kode organisasi '${code}' sudah digunakan`);
    }

    const created = await this.prisma.organization.create({
      data: {
        code,
        name: dto.name.trim(),
        type: dto.type || 'OPD',
        description: dto.description?.trim() || null,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        createdByUserId: actor.id,
      },
    });

    this.logger.log(
      `Organisasi baru dibuat: ${created.code} (${created.name}) oleh ${actor.username || actor.id}`,
    );

    return {
      statusCode: 201,
      message: `Organisasi '${created.name}' berhasil ditambahkan`,
      data: created,
    };
  }

  /**
   * Memperbarui data organisasi
   */
  async updateOrganization(
    id: string,
    dto: UpdateOrganizationDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'organizations', 'update');
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) {
      throw new NotFoundException(`Organisasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, org, {
      orgSelfIdMatch: true,
      actionLabel: 'mengubah',
    });

    const updateData: Record<string, any> = {};
    if (dto.code !== undefined) {
      const normalized = this.normalizeCode(dto.code);
      if (normalized !== org.code) {
        const duplicate = await this.prisma.organization.findUnique({
          where: { code: normalized },
        });
        if (duplicate) {
          throw new ConflictException(
            `Kode organisasi '${normalized}' sudah digunakan`,
          );
        }
        updateData.code = normalized;
      }
    }
    if (dto.name !== undefined) updateData.name = dto.name.trim();
    if (dto.type !== undefined) updateData.type = dto.type;
    if (dto.description !== undefined) {
      updateData.description = dto.description.trim() || null;
    }
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    const updated = await this.prisma.organization.update({
      where: { id },
      data: updateData,
    });

    return {
      statusCode: 200,
      message: `Organisasi '${updated.name}' berhasil diperbarui`,
      data: updated,
    };
  }

  /**
   * Menghapus organisasi (jika belum terhubung ke pengguna/aplikasi)
   */
  async deleteOrganization(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'organizations', 'delete');
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, clientApps: true } },
      },
    });
    if (!org) {
      throw new NotFoundException(`Organisasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, org, {
      orgSelfIdMatch: true,
      actionLabel: 'menghapus',
    });

    if (org._count.users > 0 || org._count.clientApps > 0) {
      throw new ConflictException(
        `Organisasi '${org.name}' masih terhubung dengan ${org._count.users} pengguna dan ${org._count.clientApps} aplikasi. Pindahkan terlebih dahulu sebelum menghapus.`,
      );
    }

    await this.prisma.organization.delete({ where: { id } });

    return {
      statusCode: 200,
      message: `Organisasi '${org.name}' berhasil dihapus`,
    };
  }
}
