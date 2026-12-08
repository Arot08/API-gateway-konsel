import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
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
   * Menjamin seluruh permission menu dan default selalu terdaftar di database saat aplikasi dimulai
   */
  async onModuleInit() {
    try {
      const defaultMenuPermissions = [
        { code: 'menu:dashboard', description: 'Akses Menu Dashboard Utama' },
        { code: 'menu:applications', description: 'Akses Menu Manajemen Aplikasi Terdaftar' },
        { code: 'menu:whitelist', description: 'Akses Menu Whitelist IP & Batasan Akses Desa' },
        { code: 'menu:credentials', description: 'Akses Menu Kredensial & Manajemen OAuth 2.0' },
        { code: 'menu:siskeudes', description: 'Akses Menu Eksplorasi Data SISKEUDES 2025' },
        { code: 'menu:monitoring', description: 'Akses Menu Monitoring API & Performa Sistem' },
        { code: 'menu:users', description: 'Akses Menu Manajemen Pengguna' },
        { code: 'menu:roles', description: 'Akses Menu Peran & Hak Akses Menu' },
        { code: 'menu:audit', description: 'Akses Menu Audit Trail Aktivitas' },
        { code: 'menu:settings', description: 'Akses Menu Pengaturan & Informasi Gateway' },
      ];

      for (const p of defaultMenuPermissions) {
        await this.prisma.permission.upsert({
          where: { code: p.code },
          create: {
            code: p.code,
            groupName: 'MENU_ACCESS',
            description: p.description,
          },
          update: { description: p.description },
        });
      }
      this.logger.log('Seluruh master permission menu client berhasil disinkronisasi.');
    } catch (err: any) {
      this.logger.warn(`Gagal sinkronisasi master permission: ${err.message}`);
    }
  }

  /**
   * Mengambil daftar pengguna beserta perannya
   */
  async getUsers(search?: string, roleFilter?: string) {
    const whereClause: any = {};

    if (search) {
      whereClause.OR = [
        { fullName: { contains: search } },
        { email: { contains: search } },
        { username: { contains: search } },
      ];
    }

    if (roleFilter) {
      whereClause.roles = {
        some: {
          role: {
            name: roleFilter,
          },
        },
      };
    }

    const users = await this.prisma.user.findMany({
      where: whereClause,
      include: {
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
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        roles,
        permissions,
      };
    });
  }

  /**
   * Mengambil detail satu pengguna
   */
  async getUserById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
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
  async createUser(dto: CreateUserDto) {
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

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const newUser = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email: dto.email.toLowerCase().trim(),
        username: dto.username.toLowerCase().trim(),
        passwordHash,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        roles: {
          create: [
            {
              roleId: role.id,
            },
          ],
        },
      },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    this.logger.log(`Pengguna baru dibuat: ${newUser.username} (${newUser.email})`);

    return {
      statusCode: 201,
      message: 'Pengguna berhasil ditambahkan',
      data: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        username: newUser.username,
        isActive: newUser.isActive,
        createdAt: newUser.createdAt,
        roles: newUser.roles.map((r) => r.role.name),
      },
    };
  }

  /**
   * Memperbarui informasi pengguna
   */
  async updateUser(id: string, dto: UpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`Pengguna dengan ID ${id} tidak ditemukan`);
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

    // Update role jika disertakan
    if (dto.roleId) {
      const roleExists = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });
      if (!roleExists) {
        throw new NotFoundException(`Role dengan ID ${dto.roleId} tidak ditemukan`);
      }

      // Hapus relasi role lama, ganti dengan yang baru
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
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    // Cabut seluruh refresh token aktif jika kata sandi diubah atau akun dinonaktifkan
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
        updatedAt: updatedUser.updatedAt,
        roles: updatedUser.roles.map((r) => r.role.name),
      },
    };
  }

  /**
   * Mengubah status aktif/nonaktif pengguna
   */
  async toggleStatus(id: string, dto: UpdateUserStatusDto) {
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

    // Cegah penonaktifan satu-satunya SUPER_ADMIN yang masih aktif
    if (!dto.isActive && user.roles.some((r) => r.role.name === 'SUPER_ADMIN')) {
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

    // Cabut seluruh refresh token aktif jika akun dinonaktifkan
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
   * Menghapus pengguna
   */
  async deleteUser(id: string) {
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

    // Cegah penghapusan jika ini satu-satunya SUPER_ADMIN
    const isSuperAdmin = user.roles.some((r) => r.role.name === 'SUPER_ADMIN');
    if (isSuperAdmin) {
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

  /**
   * Membuat Peran Baru dan menetapkan izin menu
   */
  async createRole(dto: CreateRoleDto) {
    const normalizedName = dto.name.toUpperCase().trim().replace(/\s+/g, '_');
    const existing = await this.prisma.role.findUnique({
      where: { name: normalizedName },
    });

    if (existing) {
      throw new ConflictException(`Peran dengan nama ${normalizedName} sudah ada`);
    }

    // Cari permission IDs berdasarkan permissionCodes
    let permissionConnect: { permissionId: number }[] = [];
    if (dto.permissionCodes && dto.permissionCodes.length > 0) {
      for (const code of dto.permissionCodes) {
        await this.prisma.permission.upsert({
          where: { code },
          create: {
            code,
            groupName: code.startsWith('menu:') ? 'MENU_ACCESS' : 'GENERAL',
            description: `Hak akses ${code}`,
          },
          update: {},
        });
      }

      const matched = await this.prisma.permission.findMany({
        where: { code: { in: dto.permissionCodes } },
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
   * Memperbarui Peran (Nama, Deskripsi, Hak Akses Menu/Permissions)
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
      // Cegah mengubah nama SUPER_ADMIN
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

    // Update izin/permissions jika disertakan
    if (dto.permissionCodes !== undefined) {
      // Hapus relasi role_permissions lama
      await this.prisma.rolePermission.deleteMany({
        where: { roleId: id },
      });

      if (dto.permissionCodes.length > 0) {
        for (const code of dto.permissionCodes) {
          await this.prisma.permission.upsert({
            where: { code },
            create: {
              code,
              groupName: code.startsWith('menu:') ? 'MENU_ACCESS' : 'GENERAL',
              description: `Hak akses ${code}`,
            },
            update: {},
          });
        }

        const matched = await this.prisma.permission.findMany({
          where: { code: { in: dto.permissionCodes } },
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

