import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import {
  assertRecordScope,
  buildOwnershipWhere,
  GRANULAR_PERMISSION_CATALOG,
  hasActionPermission,
  isSuperAdmin,
  resolveScope,
  type AuthenticatedDashboardUser,
} from '../../common/utils/permission-scope.util.js';
import { PrismaService } from '../../database/prisma.service.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Injectable()
export class UserService implements OnModuleInit {
  private readonly logger = new Logger(UserService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Menjamin seluruh master permission (menu + granular CRUD 4-scope) selalu terdaftar saat startup.
   * Juga memberikan default granular permissions untuk ADMIN_OPD bila belum pernah dikonfigurasi.
   */
  async onModuleInit() {
    try {
      for (const p of GRANULAR_PERMISSION_CATALOG) {
        await this.prisma.permission.upsert({
          where: { code: p.code },
          create: {
            code: p.code,
            groupName: p.groupName,
            description: p.description,
          },
          update: {
            groupName: p.groupName,
            description: p.description,
          },
        });
      }

      // Sinkronkan seluruh permission ke SUPER_ADMIN
      const superAdminRole = await this.prisma.role.findUnique({
        where: { name: 'SUPER_ADMIN' },
      });
      if (superAdminRole) {
        const allPerms = await this.prisma.permission.findMany({
          where: {
            code: { in: GRANULAR_PERMISSION_CATALOG.map((p) => p.code) },
          },
        });
        await this.prisma.rolePermission.createMany({
          data: allPerms.map((p) => ({
            roleId: superAdminRole.id,
            permissionId: p.id,
          })),
          skipDuplicates: true,
        });
      }

      // Berikan default granular scope 'org' untuk ADMIN_OPD jika belum memiliki izin granular apa pun
      const adminOpdRole = await this.prisma.role.findUnique({
        where: { name: 'ADMIN_OPD' },
        include: { permissions: { include: { permission: true } } },
      });
      if (adminOpdRole) {
        const existingCodes = adminOpdRole.permissions.map(
          (rp) => rp.permission.code,
        );
        const hasAnyGranular = existingCodes.some(
          (c) =>
            c.startsWith('applications:') ||
            c.startsWith('whitelist:') ||
            c.startsWith('credentials:') ||
            c.startsWith('organizations:') ||
            c.startsWith('users:'),
        );

        if (!hasAnyGranular) {
          const defaultOpdCodes = [
            'menu:dashboard',
            'menu:organizations',
            'menu:applications',
            'menu:whitelist',
            'menu:credentials',
            'menu:siskeudes',
            'menu:monitoring',
            'applications:read:org',
            'applications:create',
            'applications:update:org',
            'applications:scopes:org',
            'whitelist:read:org',
            'whitelist:create:org',
            'whitelist:update:org',
            'whitelist:delete:org',
            'credentials:read:org',
            'organizations:read:org',
          ];
          const matched = await this.prisma.permission.findMany({
            where: { code: { in: defaultOpdCodes } },
          });
          await this.prisma.rolePermission.createMany({
            data: matched.map((p) => ({
              roleId: adminOpdRole.id,
              permissionId: p.id,
            })),
            skipDuplicates: true,
          });
        }
      }

      this.logger.log(
        `Seluruh ${GRANULAR_PERMISSION_CATALOG.length} master permission granular berhasil disinkronisasi.`,
      );
    } catch (err: any) {
      this.logger.warn(`Gagal sinkronisasi master permission: ${err.message}`);
    }
  }

  /**
   * Mengambil daftar pengguna sesuai cakupan scope (own / org / all)
   */
  async getUsers(
    actor: AuthenticatedDashboardUser,
    search?: string,
    roleFilter?: string,
  ) {
    const scope = resolveScope(actor, 'users', 'read');
    const ownershipWhere = buildOwnershipWhere(scope, actor, {
      selfIdMatch: true,
    });

    const andConditions: any[] = [];
    if (Object.keys(ownershipWhere).length > 0) {
      andConditions.push(ownershipWhere);
    }

    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { fullName: { contains: q } },
          { email: { contains: q } },
          { username: { contains: q } },
        ],
      });
    }

    if (roleFilter && roleFilter.trim()) {
      andConditions.push({
        roles: {
          some: {
            role: {
              name: roleFilter.trim(),
            },
          },
        },
      });
    }

    const whereClause = andConditions.length > 0 ? { AND: andConditions } : {};

    const users = await this.prisma.user.findMany({
      where: whereClause,
      include: {
        organization: {
          select: { id: true, code: true, name: true, type: true },
        },
        createdBy: {
          select: { id: true, fullName: true, username: true },
        },
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((u) => {
      const roles = u.roles.map((ur) => ({
        id: ur.role.id,
        name: ur.role.name,
        description: ur.role.description,
      }));

      const permissions = Array.from(
        new Set(
          u.roles.flatMap((ur) =>
            ur.role.permissions.map((rp) => rp.permission.code),
          ),
        ),
      );

      return {
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        isActive: u.isActive,
        organizationId: u.organizationId,
        organization: u.organization,
        createdByUserId: u.createdByUserId,
        createdBy: u.createdBy,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        roles,
        permissions,
      };
    });
  }

  /**
   * Mengambil detail satu pengguna (dengan pengecekan scope)
   */
  async getUserById(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'users', 'read');
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        organization: {
          select: { id: true, code: true, name: true, type: true },
        },
        createdBy: {
          select: { id: true, fullName: true, username: true },
        },
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`Pengguna dengan ID ${id} tidak ditemukan`);
    }

    assertRecordScope(scope, actor, user, {
      selfIdMatch: true,
      actionLabel: 'melihat',
    });

    const roles = user.roles.map((ur) => ({
      id: ur.role.id,
      name: ur.role.name,
      description: ur.role.description,
    }));

    const permissions = Array.from(
      new Set(
        user.roles.flatMap((ur) =>
          ur.role.permissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      organizationId: user.organizationId,
      organization: user.organization,
      createdByUserId: user.createdByUserId,
      createdBy: user.createdBy,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      roles,
      permissions,
    };
  }

  /**
   * Menambahkan pengguna baru
   */
  async createUser(dto: CreateUserDto, actor: AuthenticatedDashboardUser) {
    if (!hasActionPermission(actor, 'users:create')) {
      throw new ForbiddenException(
        'Anda tidak memiliki izin untuk menambah pengguna baru.',
      );
    }

    const existingEmail = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    if (existingEmail) {
      throw new ConflictException(`Email ${dto.email} sudah digunakan`);
    }

    const existingUsername = await this.prisma.user.findUnique({
      where: { username: dto.username.toLowerCase().trim() },
    });
    if (existingUsername) {
      throw new ConflictException(`Username ${dto.username} sudah digunakan`);
    }

    const role = await this.prisma.role.findUnique({
      where: { id: dto.roleId },
    });
    if (!role) {
      throw new NotFoundException(`Role dengan ID ${dto.roleId} tidak ditemukan`);
    }

    // Cegah eskalasi hak akses: non-SUPER_ADMIN tidak boleh membuat akun SUPER_ADMIN
    if (role.name === 'SUPER_ADMIN' && !isSuperAdmin(actor)) {
      throw new ForbiddenException(
        'Hanya SUPER_ADMIN yang dapat membuat akun dengan peran SUPER_ADMIN.',
      );
    }

    // Tentukan organizationId sesuai scope pembuat
    const readScope = resolveScope(actor, 'users', 'read');
    let organizationId: string | null = null;
    if (isSuperAdmin(actor) || readScope === 'all') {
      if (dto.organizationId) {
        const org = await this.prisma.organization.findUnique({
          where: { id: dto.organizationId },
        });
        if (!org) {
          throw new NotFoundException(
            `Organisasi dengan ID '${dto.organizationId}' tidak ditemukan`,
          );
        }
        organizationId = org.id;
      }
    } else {
      organizationId = actor.organizationId ?? null;
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const newUser = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email: dto.email.toLowerCase().trim(),
        username: dto.username.toLowerCase().trim(),
        passwordHash,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        organizationId,
        createdByUserId: actor.id,
        roles: {
          create: [
            {
              roleId: role.id,
            },
          ],
        },
      },
      include: {
        organization: {
          select: { id: true, code: true, name: true, type: true },
        },
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    this.logger.log(
      `Pengguna baru dibuat: ${newUser.username} (${newUser.email}) oleh ${actor.username || actor.id}`,
    );

    return {
      statusCode: 201,
      message: 'Pengguna berhasil ditambahkan',
      data: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        username: newUser.username,
        isActive: newUser.isActive,
        organizationId: newUser.organizationId,
        organization: newUser.organization,
        createdAt: newUser.createdAt,
        roles: newUser.roles.map((r) => r.role.name),
      },
    };
  }

  /**
   * Memperbarui informasi pengguna sesuai scope update (own / org / all)
   */
  async updateUser(
    id: string,
    dto: UpdateUserDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'users', 'update');
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: { include: { role: true } },
      },
    });
    if (!user) {
      throw new NotFoundException(`Pengguna dengan ID ${id} tidak ditemukan`);
    }

    assertRecordScope(scope, actor, user, {
      selfIdMatch: true,
      actionLabel: 'mengubah',
    });

    const targetIsSuperAdmin = user.roles.some(
      (r) => r.role.name === 'SUPER_ADMIN',
    );
    if (targetIsSuperAdmin && !isSuperAdmin(actor)) {
      throw new ForbiddenException(
        'Hanya SUPER_ADMIN yang dapat mengubah akun SUPER_ADMIN.',
      );
    }

    if (dto.email && dto.email.toLowerCase().trim() !== user.email) {
      const duplicate = await this.prisma.user.findUnique({
        where: { email: dto.email.toLowerCase().trim() },
      });
      if (duplicate) {
        throw new ConflictException(`Email ${dto.email} sudah digunakan`);
      }
    }

    if (dto.username && dto.username.toLowerCase().trim() !== user.username) {
      const duplicate = await this.prisma.user.findUnique({
        where: { username: dto.username.toLowerCase().trim() },
      });
      if (duplicate) {
        throw new ConflictException(`Username ${dto.username} sudah digunakan`);
      }
    }

    const updateData: any = {};
    if (dto.fullName) updateData.fullName = dto.fullName.trim();
    if (dto.email) updateData.email = dto.email.toLowerCase().trim();
    if (dto.username) updateData.username = dto.username.toLowerCase().trim();
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;
    if (dto.password) {
      updateData.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    if (dto.organizationId !== undefined) {
      if (dto.organizationId === null || dto.organizationId === '') {
        if (scope !== 'all' && !isSuperAdmin(actor)) {
          throw new ForbiddenException(
            'Anda tidak memiliki izin melepas organisasi pengguna.',
          );
        }
        updateData.organizationId = null;
      } else {
        if (
          scope !== 'all' &&
          !isSuperAdmin(actor) &&
          dto.organizationId !== actor.organizationId
        ) {
          throw new ForbiddenException(
            'Anda tidak dapat memindahkan pengguna ke organisasi lain.',
          );
        }
        const org = await this.prisma.organization.findUnique({
          where: { id: dto.organizationId },
        });
        if (!org) {
          throw new NotFoundException(
            `Organisasi dengan ID '${dto.organizationId}' tidak ditemukan`,
          );
        }
        updateData.organizationId = org.id;
      }
    }

    if (dto.roleId) {
      const roleExists = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });
      if (!roleExists) {
        throw new NotFoundException(`Role dengan ID ${dto.roleId} tidak ditemukan`);
      }

      if (roleExists.name === 'SUPER_ADMIN' && !isSuperAdmin(actor)) {
        throw new ForbiddenException(
          'Hanya SUPER_ADMIN yang dapat menetapkan peran SUPER_ADMIN.',
        );
      }

      await this.prisma.userRole.deleteMany({
        where: { userId: id },
      });

      await this.prisma.userRole.create({
        data: {
          userId: id,
          roleId: dto.roleId,
        },
      });
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: updateData,
      include: {
        organization: {
          select: { id: true, code: true, name: true, type: true },
        },
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (dto.password || dto.isActive === false) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, isRevoked: false },
        data: { isRevoked: true },
      });
    }

    return {
      statusCode: 200,
      message: 'Data pengguna berhasil diperbarui',
      data: {
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        username: updatedUser.username,
        isActive: updatedUser.isActive,
        organizationId: updatedUser.organizationId,
        organization: updatedUser.organization,
        updatedAt: updatedUser.updatedAt,
        roles: updatedUser.roles.map((r) => r.role.name),
      },
    };
  }

  /**
   * Mengubah status aktif/nonaktif pengguna
   */
  async toggleStatus(
    id: string,
    dto: UpdateUserStatusDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'users', 'update');
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });
    if (!user) {
      throw new NotFoundException(`Pengguna dengan ID ${id} tidak ditemukan`);
    }

    assertRecordScope(scope, actor, user, {
      selfIdMatch: true,
      actionLabel: 'mengubah status',
    });

    const targetIsSuperAdmin = user.roles.some(
      (r) => r.role.name === 'SUPER_ADMIN',
    );
    if (targetIsSuperAdmin && !isSuperAdmin(actor)) {
      throw new ForbiddenException(
        'Hanya SUPER_ADMIN yang dapat mengubah status akun SUPER_ADMIN.',
      );
    }

    if (!dto.isActive && targetIsSuperAdmin) {
      const activeSuperAdmins = await this.prisma.userRole.count({
        where: {
          role: { name: 'SUPER_ADMIN' },
          user: { isActive: true },
        },
      });
      if (activeSuperAdmins <= 1 && user.isActive) {
        throw new BadRequestException(
          'Tidak dapat menonaktifkan satu-satunya akun SUPER_ADMIN yang aktif di sistem',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive: dto.isActive },
    });

    if (!dto.isActive) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, isRevoked: false },
        data: { isRevoked: true },
      });
    }

    return {
      statusCode: 200,
      message: `Status akun pengguna berhasil ${dto.isActive ? 'diaktifkan' : 'dinonaktifkan'}`,
      data: {
        id: updated.id,
        username: updated.username,
        isActive: updated.isActive,
      },
    };
  }

  /**
   * Menghapus pengguna sesuai scope delete (own / org / all)
   */
  async deleteUser(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'users', 'delete');
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`Pengguna dengan ID ${id} tidak ditemukan`);
    }

    if (user.id === actor.id) {
      throw new BadRequestException(
        'Anda tidak dapat menghapus akun Anda sendiri yang sedang login.',
      );
    }

    assertRecordScope(scope, actor, user, { actionLabel: 'menghapus' });

    const targetIsSuperAdmin = user.roles.some(
      (r) => r.role.name === 'SUPER_ADMIN',
    );
    if (targetIsSuperAdmin) {
      if (!isSuperAdmin(actor)) {
        throw new ForbiddenException(
          'Hanya SUPER_ADMIN yang dapat menghapus akun SUPER_ADMIN.',
        );
      }

      const totalSuperAdmins = await this.prisma.userRole.count({
        where: {
          role: {
            name: 'SUPER_ADMIN',
          },
        },
      });

      if (totalSuperAdmins <= 1) {
        throw new BadRequestException(
          'Tidak dapat menghapus satu-satunya akun SUPER_ADMIN di sistem',
        );
      }
    }

    await this.prisma.user.delete({ where: { id } });

    return {
      statusCode: 200,
      message: `Pengguna ${user.fullName} (${user.username}) berhasil dihapus`,
    };
  }

  /**
   * Mengambil daftar seluruh peran (Roles) beserta jumlah user dan permission masing-masing
   */
  async getRoles() {
    const roles = await this.prisma.role.findMany({
      include: {
        _count: {
          select: { users: true },
        },
        permissions: {
          include: {
            permission: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      userCount: r._count.users,
      permissions: r.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        groupName: rp.permission.groupName,
        description: rp.permission.description,
      })),
      createdAt: r.createdAt,
    }));
  }

  private resolvePermissionGroup(code: string): string {
    const catalogMatch = GRANULAR_PERMISSION_CATALOG.find(
      (p) => p.code === code,
    );
    if (catalogMatch) return catalogMatch.groupName;
    if (code.startsWith('menu:')) return 'MENU_ACCESS';
    if (code.startsWith('applications:')) return 'APPLICATIONS';
    if (code.startsWith('whitelist:')) return 'WHITELIST';
    if (code.startsWith('credentials:')) return 'CREDENTIALS';
    if (code.startsWith('users:')) return 'USERS';
    if (code.startsWith('organizations:')) return 'ORGANIZATIONS';
    if (code.startsWith('roles:')) return 'ROLES';
    return 'GENERAL';
  }

  /**
   * Membuat Peran Baru dan menetapkan matriks hak akses
   */
  async createRole(dto: CreateRoleDto) {
    const normalizedName = dto.name.toUpperCase().trim().replace(/\s+/g, '_');
    const existing = await this.prisma.role.findUnique({
      where: { name: normalizedName },
    });

    if (existing) {
      throw new ConflictException(`Peran dengan nama ${normalizedName} sudah ada`);
    }

    const uniqueCodes = Array.from(new Set(dto.permissionCodes || []));
    let permissionConnect: { permissionId: number }[] = [];
    if (uniqueCodes.length > 0) {
      for (const code of uniqueCodes) {
        const catalogItem = GRANULAR_PERMISSION_CATALOG.find(
          (p) => p.code === code,
        );
        await this.prisma.permission.upsert({
          where: { code },
          create: {
            code,
            groupName: this.resolvePermissionGroup(code),
            description: catalogItem?.description || `Hak akses ${code}`,
          },
          update: {},
        });
      }

      const matched = await this.prisma.permission.findMany({
        where: { code: { in: uniqueCodes } },
      });
      permissionConnect = matched.map((p) => ({ permissionId: p.id }));
    }

    const newRole = await this.prisma.role.create({
      data: {
        name: normalizedName,
        description: dto.description?.trim(),
        permissions: {
          create: permissionConnect,
        },
      },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return {
      statusCode: 201,
      message: `Peran ${newRole.name} berhasil dibuat`,
      data: {
        id: newRole.id,
        name: newRole.name,
        description: newRole.description,
        permissions: newRole.permissions.map((rp) => rp.permission.code),
      },
    };
  }

  /**
   * Memperbarui Peran (Nama, Deskripsi, Matriks Hak Akses)
   */
  async updateRole(id: number, dto: UpdateRoleDto) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { permissions: true },
    });

    if (!role) {
      throw new NotFoundException(`Peran dengan ID ${id} tidak ditemukan`);
    }

    const updateData: any = {};
    if (dto.name && dto.name.trim() !== role.name) {
      if (role.name === 'SUPER_ADMIN') {
        throw new BadRequestException('Nama peran SUPER_ADMIN tidak boleh diubah');
      }
      const normalizedName = dto.name.toUpperCase().trim().replace(/\s+/g, '_');
      const duplicate = await this.prisma.role.findUnique({
        where: { name: normalizedName },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`Nama peran ${normalizedName} sudah digunakan`);
      }
      updateData.name = normalizedName;
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description.trim();
    }

    if (dto.permissionCodes !== undefined) {
      const uniqueCodes = Array.from(new Set(dto.permissionCodes));
      await this.prisma.rolePermission.deleteMany({
        where: { roleId: id },
      });

      if (uniqueCodes.length > 0) {
        for (const code of uniqueCodes) {
          const catalogItem = GRANULAR_PERMISSION_CATALOG.find(
            (p) => p.code === code,
          );
          await this.prisma.permission.upsert({
            where: { code },
            create: {
              code,
              groupName: this.resolvePermissionGroup(code),
              description: catalogItem?.description || `Hak akses ${code}`,
            },
            update: {},
          });
        }

        const matched = await this.prisma.permission.findMany({
          where: { code: { in: uniqueCodes } },
        });

        if (matched.length > 0) {
          await this.prisma.rolePermission.createMany({
            data: matched.map((p) => ({
              roleId: id,
              permissionId: p.id,
            })),
          });
        }
      }
    }

    const updated = await this.prisma.role.update({
      where: { id },
      data: updateData,
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return {
      statusCode: 200,
      message: `Peran ${updated.name} berhasil diperbarui`,
      data: {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        permissions: updated.permissions.map((rp) => rp.permission.code),
      },
    };
  }

  /**
   * Menghapus Peran
   */
  async deleteRole(id: number) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });

    if (!role) {
      throw new NotFoundException(`Peran dengan ID ${id} tidak ditemukan`);
    }

    if (role.name === 'SUPER_ADMIN') {
      throw new BadRequestException('Peran dasar SUPER_ADMIN tidak boleh dihapus');
    }

    if (role._count.users > 0) {
      throw new ConflictException(
        `Peran ${role.name} sedang digunakan oleh ${role._count.users} pengguna. Silakan pindahkan peran pengguna terlebih dahulu sebelum menghapus.`,
      );
    }

    await this.prisma.role.delete({ where: { id } });

    return {
      statusCode: 200,
      message: `Peran ${role.name} berhasil dihapus`,
    };
  }

  /**
   * Mengambil seluruh master Permission
   */
  async getPermissions() {
    return this.prisma.permission.findMany({
      orderBy: [{ groupName: 'asc' }, { code: 'asc' }],
    });
  }
}
